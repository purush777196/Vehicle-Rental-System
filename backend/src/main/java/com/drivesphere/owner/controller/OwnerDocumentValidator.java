package com.drivesphere.owner.controller;

import com.drivesphere.common.exception.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.Arrays;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

final class OwnerDocumentValidator {
    private static final Map<String, Set<String>> TYPES = Map.of(
            "IDENTITY", Set.of("PAN Card", "Aadhaar Card (Masked)", "Passport", "Driving Licence"),
            "BUSINESS", Set.of("GST Registration Certificate", "Business Registration (Udyam / COI)",
                    "Business Address Proof", "Cancelled Cheque / Bank Proof"));

    static byte[] validate(String category, String type, MultipartFile file) throws IOException {
        if (!TYPES.getOrDefault(category, Set.of()).contains(type)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid document type for category");
        }
        return validateFile(file);
    }

    static byte[] validateFile(MultipartFile file) throws IOException {
        if (file.isEmpty() || file.getSize() > 5 * 1024 * 1024) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Upload a non-empty file up to 5 MB");
        }
        String name = file.getOriginalFilename();
        if (name == null || name.length() > 255 || name.contains("/") || name.contains("\\")
                || name.chars().anyMatch(Character::isISOControl) || name.lastIndexOf('.') < 1) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid document filename");
        }
        byte[] bytes = file.getBytes();
        String mime = file.getContentType();
        boolean valid = switch (name.substring(name.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT)) {
            case "pdf" -> "application/pdf".equals(mime) && startsWith(bytes, "255044462d");
            case "jpg", "jpeg" -> "image/jpeg".equals(mime) && startsWith(bytes, "ffd8ff");
            case "png" -> "image/png".equals(mime) && startsWith(bytes, "89504e470d0a1a0a");
            default -> false;
        };
        if (!valid) throw new ApiException(HttpStatus.BAD_REQUEST, "Expected a PDF, JPG or PNG matching its filename and MIME type");
        return bytes;
    }

    private static boolean startsWith(byte[] bytes, String hex) {
        byte[] signature = HexFormat.of().parseHex(hex);
        return bytes.length > signature.length && Arrays.equals(bytes, 0, signature.length, signature, 0, signature.length);
    }
}
