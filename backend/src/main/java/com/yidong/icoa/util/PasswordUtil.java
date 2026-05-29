package com.yidong.icoa.util;

import org.springframework.security.crypto.bcrypt.BCrypt;

public final class PasswordUtil {
    private PasswordUtil() {}

    public static String encode(String plainPassword) {
        return BCrypt.hashpw(plainPassword, BCrypt.gensalt());
    }

    public static boolean matches(String plainPassword, String storedHash) {
        try {
            return BCrypt.checkpw(plainPassword, storedHash);
        } catch (Exception e) {
            return false;
        }
    }

    public static boolean isHashed(String storedValue) {
        return storedValue != null
            && (storedValue.startsWith("$2a$")
                || storedValue.startsWith("$2b$")
                || storedValue.startsWith("$2y$"));
    }
}
