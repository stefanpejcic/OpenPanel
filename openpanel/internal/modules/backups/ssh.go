package backups

import (
	"bufio"
	"context"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"log"
	"net"
	"strings"
	"time"

	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"github.com/pkg/sftp"
	"golang.org/x/crypto/ssh"
)

// loadPrivateKey auto-detects the key algorithm (Ed25519/ECDSA/RSA/DSA) from the PEM headers via ssh.ParsePrivateKey, and is used uniformly everywhere an SSH connection is opened - a restore shouldn't need a different key type than a reindex against the same destination
func loadPrivateKey(path, passphrase string) (ssh.Signer, error) {
	pemBytes, err := tenantfs.ReadFile(path)
	if err != nil {
		return nil, err
	}
	if passphrase == "" {
		return ssh.ParsePrivateKey(pemBytes)
	}
	signer, err := ssh.ParsePrivateKeyWithPassphrase(pemBytes, []byte(passphrase))
	if err != nil {
		// fall back to unencrypted parsing in case the key doesn't actually require the configured passphrase
		return ssh.ParsePrivateKey(pemBytes)
	}
	return signer, nil
}

// sshAuthMethods mirrors docker-volume-backup: the key file when it can be read, the password otherwise, the template's default SSH_IDENTITY_FILE used to fail every password-only destination
func sshAuthMethods(config map[string]string) ([]ssh.AuthMethod, error) {
	var methods []ssh.AuthMethod
	if keyPath := config["SSH_IDENTITY_FILE"]; keyPath != "" {
		signer, err := loadPrivateKey(keyPath, config["SSH_IDENTITY_PASSPHRASE"])
		switch {
		case err == nil:
			methods = append(methods, ssh.PublicKeys(signer))
		case !errors.Is(err, fs.ErrNotExist) || config["SSH_PASSWORD"] == "":
			return nil, err
		}
	}
	if password := config["SSH_PASSWORD"]; password != "" {
		methods = append(methods, ssh.Password(password))
	}
	if len(methods) == 0 {
		return nil, errors.New("no SSH password or identity file configured")
	}
	return methods, nil
}

// learnedHostKeyKey holds the key a first connect trusted until dialSSH saves it
const learnedHostKeyKey = "\x00learned_host_key"

// hostKeyCallback checks SSH_HOST_PUBLIC_KEY, older backup.env files don't have one so the first key seen is trusted and dialSSH pins it
func hostKeyCallback(config map[string]string) (ssh.HostKeyCallback, error) {
	raw := strings.TrimSpace(config["SSH_HOST_PUBLIC_KEY"])
	if raw == "" {
		return func(_ string, _ net.Addr, key ssh.PublicKey) error {
			config[learnedHostKeyKey] = strings.TrimSpace(string(ssh.MarshalAuthorizedKey(key)))
			return nil
		}, nil
	}
	key, _, _, _, err := ssh.ParseAuthorizedKey([]byte(raw))
	if err != nil {
		return nil, fmt.Errorf("invalid SSH_HOST_PUBLIC_KEY: %w", err)
	}
	return ssh.FixedHostKey(key), nil
}

// pinnedHostKeyAlgorithms limits the handshake to the pinned key's type like docker-volume-backup does, otherwise the server picks its preferred type (ECDSA first) and an ed25519 or RSA pin fails with "host key mismatch" (#1426)
func pinnedHostKeyAlgorithms(config map[string]string) []string {
	raw := strings.TrimSpace(config["SSH_HOST_PUBLIC_KEY"])
	if raw == "" {
		return nil
	}
	key, _, _, _, err := ssh.ParseAuthorizedKey([]byte(raw))
	if err != nil {
		return nil
	}
	switch key.Type() {
	case ssh.KeyAlgoRSA:
		// an ssh-rsa key signs with rsa-sha2-*, plain ssh-rsa (SHA-1) is refused by current servers
		return []string{ssh.KeyAlgoRSASHA512, ssh.KeyAlgoRSASHA256, ssh.KeyAlgoRSA}
	case ssh.CertAlgoRSAv01:
		return []string{ssh.CertAlgoRSASHA512v01, ssh.CertAlgoRSASHA256v01, ssh.CertAlgoRSAv01}
	}
	return []string{key.Type()}
}

func sshAddr(config map[string]string) string {
	port := config["SSH_PORT"]
	if port == "" {
		port = "22"
	}
	return net.JoinHostPort(config["SSH_HOST_NAME"], port)
}

// dialSSH connects to the remote backup host with the same auth and host key the backup container uses
func dialSSH(config map[string]string) (*ssh.Client, error) {
	auth, err := sshAuthMethods(config)
	if err != nil {
		return nil, err
	}
	hostKey, err := hostKeyCallback(config)
	if err != nil {
		return nil, err
	}
	clientConfig := &ssh.ClientConfig{
		User:              config["SSH_USER"],
		Auth:              auth,
		HostKeyCallback:   hostKey,
		HostKeyAlgorithms: pinnedHostKeyAlgorithms(config),
		Timeout:           15 * time.Second,
	}
	client, err := sshDial(config, clientConfig)
	if learned := config[learnedHostKeyKey]; learned != "" {
		delete(config, learnedHostKeyKey)
		if err == nil {
			config["SSH_HOST_PUBLIC_KEY"] = learned
			savePinnedHostKey(config[envOwnerKey], learned)
		}
	}
	return client, err
}

// savePinnedHostKey writes the key a first connect trusted into the account's backup.env, OpenAdmin's shared file is left to the admin
func savePinnedHostKey(userContext, key string) {
	if userContext == "" || AdminManagedBackups(userContext) {
		return
	}
	content, err := readEnvFile(userContext)
	if err != nil {
		return
	}
	lines := strings.Split(strings.TrimRight(string(content), "\n"), "\n")
	found := false
	for i, line := range lines {
		if k, _, ok := strings.Cut(strings.TrimSpace(line), "="); ok && strings.TrimSpace(k) == "SSH_HOST_PUBLIC_KEY" {
			lines[i] = "SSH_HOST_PUBLIC_KEY=" + key
			found = true
		}
	}
	if !found {
		lines = append(lines, "SSH_HOST_PUBLIC_KEY="+key)
	}
	if err := tenantfs.WriteFile(envFilePath(userContext), []byte(strings.Join(lines, "\n")+"\n"), 0o644); err != nil {
		log.Printf("BACKUPS - could not save the SSH host key for %s: %v", userContext, err)
	}
}

// sshDial is ssh.Dial with the destination address policy of the other backup stores
func sshDial(config map[string]string, clientConfig *ssh.ClientConfig) (*ssh.Client, error) {
	addr := sshAddr(config)
	conn, err := dialRemote(config, addr)
	if err != nil {
		return nil, err
	}
	// ssh.Dial used to bound the handshake with clientConfig.Timeout, keep that
	if clientConfig.Timeout > 0 {
		_ = conn.SetDeadline(time.Now().Add(clientConfig.Timeout))
	}
	c, chans, reqs, err := ssh.NewClientConn(conn, addr, clientConfig)
	if err != nil {
		conn.Close()
		return nil, err
	}
	_ = conn.SetDeadline(time.Time{})
	return ssh.NewClient(c, chans, reqs), nil
}

// errGotHostKey stops the handshake once the host key is in, fetchHostKey doesn't need to log in
var errGotHostKey = errors.New("got host key")

// fetchHostKey reads the destination's host key in authorized_keys form, docker-volume-backup refuses SSH without one
func fetchHostKey(config map[string]string) (string, error) {
	var found string
	clientConfig := &ssh.ClientConfig{
		User: config["SSH_USER"],
		HostKeyCallback: func(_ string, _ net.Addr, key ssh.PublicKey) error {
			found = strings.TrimSpace(string(ssh.MarshalAuthorizedKey(key)))
			return errGotHostKey
		},
		Timeout: 15 * time.Second,
	}
	_, err := sshDial(config, clientConfig)
	if found != "" {
		return found, nil
	}
	if err == nil {
		err = errors.New("no host key received")
	}
	return "", err
}

// runSSHCommand runs a single command over a fresh channel/session on the shared connection and returns stdout only
func runSSHCommand(client *ssh.Client, command string) (string, error) {
	session, err := client.NewSession()
	if err != nil {
		return "", err
	}
	defer session.Close()

	stdout, err := session.StdoutPipe()
	if err != nil {
		return "", err
	}
	if err := session.Start(command); err != nil {
		return "", err
	}
	// the remote host is the account's choice, so don't keep more of its output than a real listing needs
	out, err := io.ReadAll(io.LimitReader(stdout, int64(maxListedBytes)+1))
	if err != nil {
		return "", err
	}
	if len(out) > maxListedBytes {
		return "", errListingTooLarge
	}
	return string(out), session.Wait()
}

// sshStore is the remoteStore implementation for the "ssh" backup.env section. Each method opens its own short-lived connection rather than sharing one across a doReindex run - simpler than plumbing connection lifetime through the remoteStore interface for a destination that's only reindexed manually.
type sshStore struct {
	config map[string]string
}

// List reports the remote backup directory's entries via SFTP rather than shelling out to `ls`, so it works the same regardless of what shell (or lack thereof) the SSH destination provides
func (s *sshStore) List(ctx context.Context) ([]remoteFile, error) {
	client, err := dialSSH(s.config)
	if err != nil {
		return nil, err
	}
	defer client.Close()

	sftpClient, err := sftp.NewClient(client)
	if err != nil {
		return nil, err
	}
	defer sftpClient.Close()

	remotePath := strings.TrimRight(s.config["SSH_REMOTE_PATH"], "/")
	entries, err := sftpClient.ReadDir(remotePath)
	if err != nil {
		return nil, err
	}

	var files []remoteFile
	for _, entry := range entries {
		if !entry.IsDir() {
			files = append(files, remoteFile{Name: entry.Name(), Size: entry.Size()})
		}
	}
	return files, nil
}

// sftpFile streams the file through WriteTo so pkg/sftp keeps concurrent requests in flight, plain 4 KB reads from gzip wait a full round trip each
type sftpFile struct {
	// a named field, embedding would promote File.WriteTo and io.Copy would call it while the goroutine below holds the file's lock
	file       *sftp.File
	pr         *io.PipeReader
	r          *bufio.Reader
	sftpClient *sftp.Client
	client     *ssh.Client
}

func newSFTPFile(ctx context.Context, f *sftp.File, sftpClient *sftp.Client, client *ssh.Client) *sftpFile {
	pr, pw := io.Pipe()
	go func() {
		_, err := f.WriteTo(pw)
		pw.CloseWithError(err)
	}()
	// a cancelled restore fails the next read instead of waiting for the whole file
	context.AfterFunc(ctx, func() { pr.CloseWithError(ctx.Err()) })
	return &sftpFile{file: f, pr: pr, r: bufio.NewReaderSize(pr, 1<<20), sftpClient: sftpClient, client: client}
}

func (f *sftpFile) Read(p []byte) (int, error) { return f.r.Read(p) }

// closes the sftp session and ssh connection along with the file
func (f *sftpFile) Close() error {
	f.pr.Close()
	err := f.file.Close()
	f.sftpClient.Close()
	f.client.Close()
	return err
}

func (s *sshStore) Open(ctx context.Context, filename string) (io.ReadCloser, error) {
	remotePath := strings.TrimRight(s.config["SSH_REMOTE_PATH"], "/")
	return openSFTPOrSSH(ctx, s.config, remotePath+"/"+filename, func() (io.ReadCloser, error) { return s.openSFTP(ctx, filename) })
}

func (s *sshStore) openSFTP(ctx context.Context, filename string) (io.ReadCloser, error) {
	client, err := dialSSH(s.config)
	if err != nil {
		return nil, err
	}

	sftpClient, err := sftp.NewClient(client)
	if err != nil {
		client.Close()
		return nil, err
	}

	remotePath := strings.TrimRight(s.config["SSH_REMOTE_PATH"], "/")
	remoteFile, err := sftpClient.Open(remotePath + "/" + filename)
	if err != nil {
		sftpClient.Close()
		client.Close()
		return nil, err
	}
	return newSFTPFile(ctx, remoteFile, sftpClient, client), nil
}

// ListMembers runs `tar -tzf` on the remote host, so archives without a manifest can still be indexed without downloading them
func (s *sshStore) ListMembers(ctx context.Context, filename string) (string, error) {
	client, err := dialSSH(s.config)
	if err != nil {
		return "", err
	}
	defer client.Close()

	remotePath := strings.TrimRight(s.config["SSH_REMOTE_PATH"], "/")
	return runSSHCommand(client, "tar -tzf "+shellQuoteArg(remotePath+"/"+filename)+" 2>/dev/null")
}
