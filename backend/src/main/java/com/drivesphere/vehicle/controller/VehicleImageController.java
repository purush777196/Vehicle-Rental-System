package com.drivesphere.vehicle.controller;

import com.drivesphere.auth.security.IdentityService;
import com.drivesphere.auth.security.UserPrincipal;
import com.drivesphere.common.exception.ApiException;
import com.drivesphere.common.util.JsonHelper;
import com.drivesphere.vehicle.model.VehicleEntity;
import com.drivesphere.vehicle.repository.VehicleRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.*;

@RestController
@RequestMapping("/api/vehicles/{vehicleId}/images")
public class VehicleImageController {
    private final VehicleRepository vehicles;
    private final IdentityService identity;
    private final JsonHelper json;
    private final JdbcTemplate jdbc;

    public VehicleImageController(VehicleRepository vehicles, IdentityService identity, JsonHelper json, JdbcTemplate jdbc) {
        this.vehicles = vehicles;
        this.identity = identity;
        this.json = json;
        this.jdbc = jdbc;
    }

    // Existing URLs are retained in order. Each empty slot consumes one multipart file.
    public record Gallery(List<String> previous, List<String> order) {}

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('VEHICLE_OWNER')")
    @Transactional(rollbackFor = IOException.class)
    public List<String> save(@PathVariable String vehicleId, @AuthenticationPrincipal UserPrincipal principal,
            @RequestPart Gallery gallery, @RequestPart(required = false) List<MultipartFile> files) throws IOException {
        VehicleEntity vehicle = vehicles.findByIdForUpdate(vehicleId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Vehicle not found"));
        if (!vehicle.getOwnerId().equals(identity.resolveOwnerId(principal))) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You can only manage images for your own vehicles");
        }
        List<String> current = json.readStringList(vehicle.getImagesJson());
        if (!current.equals(gallery.previous())) {
            throw new ApiException(HttpStatus.CONFLICT, "Gallery changed. Reload before saving.");
        }
        if (gallery.order() == null || gallery.order().size() > 8) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "A vehicle can have at most 8 images");
        }
        String prefix = "/vehicles/" + vehicleId + "/images/";
        List<String> removed = new ArrayList<>(current);
        List<String> saved = new ArrayList<>();
        Iterator<MultipartFile> uploads = files == null ? Collections.emptyIterator() : files.iterator();
        for (String url : gallery.order()) {
            if ("".equals(url) && uploads.hasNext()) {
                MultipartFile file = uploads.next();
                byte[] bytes = validatedImage(file);
                String id = UUID.randomUUID().toString();
                jdbc.update("INSERT INTO vehicle_images (vehicle_id, image_id, mime_type, content) VALUES (?, ?, ?, ?)",
                        vehicleId, id, file.getContentType(), bytes);
                saved.add(prefix + id);
            } else if (url != null && removed.remove(url)) {
                saved.add(url);
            } else {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Unknown or duplicate gallery image");
            }
        }
        if (uploads.hasNext()) throw new ApiException(HttpStatus.BAD_REQUEST, "Unexpected image upload");
        for (String old : removed) {
            if (old.startsWith(prefix)) {
                jdbc.update("DELETE FROM vehicle_images WHERE vehicle_id = ? AND image_id = ?",
                        vehicleId, old.substring(prefix.length()));
            }
        }
        vehicle.setImagesJson(json.toJson(saved));
        return saved;
    }

    @GetMapping("/{imageId}")
    public ResponseEntity<byte[]> read(@PathVariable String vehicleId, @PathVariable String imageId) {
        return jdbc.query("SELECT mime_type, content FROM vehicle_images WHERE vehicle_id = ? AND image_id = ?",
                rs -> {
                    if (!rs.next()) throw new ApiException(HttpStatus.NOT_FOUND, "Image not found");
                    return ResponseEntity.ok().contentType(MediaType.parseMediaType(rs.getString(1)))
                            .header("X-Content-Type-Options", "nosniff").body(rs.getBytes(2));
                }, vehicleId, imageId);
    }

    private static byte[] validatedImage(MultipartFile file) throws IOException {
        if (file.isEmpty() || file.getSize() > 5 * 1024 * 1024) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Each image must be nonempty and at most 5 MB");
        }
        String name = Objects.toString(file.getOriginalFilename(), "").toLowerCase(Locale.ROOT);
        byte[] bytes = file.getBytes();
        String mime = file.getContentType();
        boolean valid = switch (name.substring(name.lastIndexOf('.') + 1)) {
            case "jpg", "jpeg" -> "image/jpeg".equals(mime) && bytes.length > 12
                    && matches(bytes, 0, "ffd8ff") && matches(bytes, bytes.length - 2, "ffd9");
            case "png" -> "image/png".equals(mime) && bytes.length >= 45
                    && matches(bytes, 0, "89504e470d0a1a0a0000000d49484452")
                    && matches(bytes, bytes.length - 8, "49454e44ae426082");
            case "webp" -> "image/webp".equals(mime) && bytes.length >= 26
                    && matches(bytes, 0, "52494646") && matches(bytes, 8, "57454250565038")
                    && (bytes[15] == ' ' || bytes[15] == 'L' || bytes[15] == 'X')
                    && ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN).getInt(4) == bytes.length - 8;
            default -> false;
        };
        if (!valid || name.lastIndexOf('.') < 1) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Expected a JPG, PNG or WebP matching its filename and MIME type");
        }
        return bytes;
    }

    private static boolean matches(byte[] bytes, int offset, String hex) {
        byte[] signature = HexFormat.of().parseHex(hex);
        return Arrays.equals(bytes, offset, offset + signature.length, signature, 0, signature.length);
    }
}
