package auth

import (
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

func TestParseJWT(t *testing.T) {
	secret := []byte("test-secret")

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{
		"sub": "42",
		"exp": time.Now().Add(time.Hour).Unix(),
		"pwd": "abc",
	})
	signed, err := token.SignedString(secret)
	if err != nil {
		t.Fatalf("signing test token: %v", err)
	}

	userID, pwd, _, err := parseJWT(signed, secret)
	if err != nil {
		t.Fatalf("parseJWT: %v", err)
	}
	if userID != 42 || pwd != "abc" {
		t.Errorf("userID, pwd = %d, %q, want 42, abc", userID, pwd)
	}
}

func TestParseJWTWrongSecret(t *testing.T) {
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{"sub": "1"})
	signed, err := token.SignedString([]byte("secret-a"))
	if err != nil {
		t.Fatalf("signing test token: %v", err)
	}

	if _, _, _, err := parseJWT(signed, []byte("secret-b")); err == nil {
		t.Error("expected an error validating a token against the wrong secret")
	}
}

func TestParseJWTExpired(t *testing.T) {
	secret := []byte("test-secret")
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{
		"sub": "1",
		"exp": time.Now().Add(-time.Hour).Unix(),
	})
	signed, err := token.SignedString(secret)
	if err != nil {
		t.Fatalf("signing test token: %v", err)
	}

	if _, _, _, err := parseJWT(signed, secret); err == nil {
		t.Error("expected an error for an expired token")
	}
}

func TestParseJWTRejectsAlgNone(t *testing.T) {
	// alg=none is the classic JWT attack - an unsigned token a naive verifier accepts anyway
	unsigned := "eyJhbGciOiJub25lIn0.eyJzdWIiOiIxIn0."
	if _, _, _, err := parseJWT(unsigned, []byte("test-secret")); err == nil {
		t.Error("expected alg=none token to be rejected")
	}
}

func TestParseJWTRequiresExp(t *testing.T) {
	secret := []byte("test-secret")
	signed, err := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{"sub": "1"}).SignedString(secret)
	if err != nil {
		t.Fatalf("signing test token: %v", err)
	}
	if _, _, _, err := parseJWT(signed, secret); err == nil {
		t.Error("expected a token without exp to be rejected")
	}
}
