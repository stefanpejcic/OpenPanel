// randomInt is 0 to max-1 from the browser's crypto, Math.random can be predicted so it must not pick passwords
function randomInt(max) {
    const limit = 4294967296 - (4294967296 % max);
    const buf = new Uint32Array(1);
    do { crypto.getRandomValues(buf); } while (buf[0] >= limit);
    return buf[0] % max;
}

// user, db_name, pass generator
function generateString(length) {
    const charset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let randomString = "";
    for (let i = 0; i < length; i++) {
        const randomIndex = randomInt(charset.length);
        randomString += charset.charAt(randomIndex);
    }
    return randomString;
}
