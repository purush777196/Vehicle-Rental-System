package com.drivesphere.integration;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "app.seed.enabled=true")
@AutoConfigureMockMvc
@ActiveProfiles("test")
class DriveSphereWorkflowIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private String login(String email, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "password", password
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode root = objectMapper.readTree(result.getResponse().getContentAsString());
        return root.get("accessToken").asText();
    }

    private org.springframework.mock.web.MockMultipartFile gallery(java.util.List<String> previous,
            java.util.List<String> order) throws Exception {
        return new org.springframework.mock.web.MockMultipartFile("gallery", "gallery.json", "application/json",
                objectMapper.writeValueAsBytes(Map.of("previous", previous, "order", order)));
    }

    @Test
    @org.springframework.test.annotation.DirtiesContext
    void ownerRentalRates() throws Exception {
        String owner = "Bearer " + login("rajesh.kapoor@example.in", "DriveSphere@123");
        String customer = "Bearer " + login("aarav.sharma@example.in", "DriveSphere@123");
        String url = "/api/owners/me/vehicles/veh-001";
        var rates = Map.of("dailyRate", 1234.56, "weeklyRate", 7000.25, "monthlyRate", 25500.99);
        String body = objectMapper.writeValueAsString(Map.of("pricing", rates));
        mockMvc.perform(put(url.replace("veh-001", "veh-003")).header("Authorization", owner)
                .contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isForbidden());
        for (var field : rates.keySet()) {
            for (var invalid : java.util.List.of(0, -1, 1.001)) {
                mockMvc.perform(put(url).header("Authorization", owner).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsBytes(Map.of("pricing", Map.of(field, invalid)))))
                        .andExpect(status().isBadRequest());
            }
        }
        var before = mockMvc.perform(get("/api/bookings").header("Authorization", owner))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        mockMvc.perform(put(url).header("Authorization", owner).contentType(MediaType.APPLICATION_JSON)
                .content(body)).andExpect(status().isOk());
        assertEquals(before, mockMvc.perform(get("/api/bookings").header("Authorization", owner))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        Instant start = Instant.now().plus(60, ChronoUnit.DAYS);
        for (String tier : java.util.List.of("DAILY", "WEEKLY", "MONTHLY")) {
            int days = switch (tier) { case "WEEKLY" -> 7; case "MONTHLY" -> 30; default -> 1; };
            var booking = mockMvc.perform(post("/api/bookings").header("Authorization", customer)
                    .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsBytes(Map.of(
                            "vehicleId", "veh-001", "durationType", tier, "pickupDate", start.toString(),
                            "returnDate", start.plus(days * 2L, ChronoUnit.DAYS).toString()))))
                    .andExpect(status().isCreated()).andReturn();
            var expected = java.math.BigDecimal.valueOf(rates.get(tier.toLowerCase() + "Rate")).multiply(java.math.BigDecimal.TWO);
            var actual = objectMapper.readTree(booking.getResponse().getContentAsString()).path("baseAmount").decimalValue();
            assertEquals(0, actual.compareTo(expected));
            start = start.plus(70, ChronoUnit.DAYS);
        }
    }

    @Test
    @org.springframework.test.annotation.DirtiesContext
    void vehicleSpecifications() throws Exception {
        String owner = "Bearer " + login("rajesh.kapoor@example.in", "DriveSphere@123");
        String path = "/api/owners/me/vehicles/veh-001";
        var details = Map.of("engineCapacityCc", 1493, "luggageCapacityLitres", 433, "mileageKmpl", 19.25,
                "safetyFeatures", java.util.List.of("ABS", "Parking Sensors"));
        mockMvc.perform(put(path.replace("veh-001", "veh-003")).header("Authorization", owner)
                .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsBytes(details)))
                .andExpect(status().isForbidden());
        for (var invalid : java.util.List.of(Map.of("engineCapacityCc", -1), Map.of("luggageCapacityLitres", -2),
                Map.of("mileageKmpl", 0), Map.of("safetyFeatures", java.util.List.of("Unknown")),
                Map.of("engineCapacityCc", 1400, "fuelType", "ELECTRIC"))) {
            mockMvc.perform(put(path).header("Authorization", owner).contentType(MediaType.APPLICATION_JSON)
                    .content(objectMapper.writeValueAsBytes(invalid))).andExpect(status().isBadRequest());
        }
        mockMvc.perform(put(path).header("Authorization", owner).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsBytes(details))).andExpect(status().isOk());
        var result = mockMvc.perform(get("/api/vehicles/veh-001")).andExpect(status().isOk()).andReturn();
        JsonNode vehicle = objectMapper.readTree(result.getResponse().getContentAsString());
        assertEquals(1493, vehicle.path("engineCapacityCc").asInt());
        assertEquals(433, vehicle.path("luggageCapacityLitres").asInt());
        assertEquals(19.25, vehicle.path("mileageKmpl").asDouble());
        String features = vehicle.path("features").toString();
        assertTrue(features.contains("Parking Sensors"));
        assertTrue(features.contains("Apple CarPlay"));
        assertFalse(features.contains("Airbags"));
    }

    @Test
    @org.springframework.test.annotation.DirtiesContext
    void vehicleActivation() throws Exception {
        String owner = "Bearer " + login("rajesh.kapoor@example.in", "DriveSphere@123");
        String customer = "Bearer " + login("aarav.sharma@example.in", "DriveSphere@123");
        String path = "/api/owners/me/vehicles/";
        String off = objectMapper.writeValueAsString(Map.of("status", "INACTIVE"));
        String on = objectMapper.writeValueAsString(Map.of("status", "AVAILABLE"));
        mockMvc.perform(put(path + "veh-003").header("Authorization", owner)
                .contentType(MediaType.APPLICATION_JSON).content(off)).andExpect(status().isForbidden());
        for (String id : java.util.List.of("veh-001", "veh-002")) {
            mockMvc.perform(put(path + id).header("Authorization", owner)
                    .contentType(MediaType.APPLICATION_JSON).content(off)).andExpect(status().isConflict());
        }
        String url = path + "veh-004";
        var disabled = mockMvc.perform(put(url).header("Authorization", owner)
                .contentType(MediaType.APPLICATION_JSON).content(off)).andExpect(status().isOk()).andReturn();
        assertEquals("INACTIVE", objectMapper.readTree(disabled.getResponse().getContentAsString()).path("status").asText());
        var catalog = mockMvc.perform(get("/api/vehicles").header("Authorization", customer)).andExpect(status().isOk()).andReturn();
        assertFalse(catalog.getResponse().getContentAsString().contains("veh-004"));
        mockMvc.perform(post("/api/bookings").header("Authorization", customer).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsBytes(Map.of("vehicleId", "veh-004",
                        "pickupDate", Instant.now().plus(25, ChronoUnit.DAYS).toString(),
                        "returnDate", Instant.now().plus(26, ChronoUnit.DAYS).toString())))).andExpect(status().isConflict());
        mockMvc.perform(put(url).header("Authorization", owner).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsBytes(Map.of("insuranceExpiry", "2020-01-01")))).andExpect(status().isOk());
        mockMvc.perform(put(url).header("Authorization", owner).contentType(MediaType.APPLICATION_JSON)
                .content(on)).andExpect(status().isConflict());
        mockMvc.perform(put(url).header("Authorization", owner).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsBytes(Map.of("insuranceExpiry", "2099-01-01")))).andExpect(status().isOk());
        mockMvc.perform(put(url).header("Authorization", owner).contentType(MediaType.APPLICATION_JSON)
                .content(on)).andExpect(status().isOk());
        mockMvc.perform(get("/api/vehicles/veh-004").header("Authorization", customer)).andExpect(status().isOk());
        mockMvc.perform(put(url).header("Authorization", owner).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsBytes(Map.of("model", "New model")))).andExpect(status().isOk());
        mockMvc.perform(put(url).header("Authorization", owner).contentType(MediaType.APPLICATION_JSON)
                .content(on)).andExpect(status().isConflict());
    }

    @Test
    @org.springframework.transaction.annotation.Transactional
    void vehicleApprovalTracking() throws Exception {
        String owner = "Bearer " + login("rajesh.kapoor@example.in", "DriveSphere@123");
        String admin = "Bearer " + login("aditya.menon@drivesphere.in", "DriveSphere@123");
        String fleet = "Bearer " + login("vikram.nair@drivesphere.in", "DriveSphere@123");
        String customer = "Bearer " + login("aarav.sharma@example.in", "DriveSphere@123");
        String vehicle = "/api/owners/me/vehicles/veh-004";
        String decision = "/api/admin/vehicles/veh-004/approval";
        String approve = objectMapper.writeValueAsString(Map.of("approvalStatus", "APPROVED"));
        for (var token : java.util.List.of(owner, fleet)) {
            mockMvc.perform(patch(decision).header("Authorization", token).contentType(MediaType.APPLICATION_JSON)
                    .content(approve)).andExpect(status().isForbidden());
        }
        mockMvc.perform(get("/api/owners/me/vehicles/veh-003/approval-status").header("Authorization", owner))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/owners/me/vehicles/veh-003/resubmit").header("Authorization", owner))
                .andExpect(status().isForbidden());
        mockMvc.perform(patch(decision).header("Authorization", admin).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsBytes(Map.of("approvalStatus", "REJECTED", "reason", "Replace RC"))))
                .andExpect(status().isOk());
        var rejected = mockMvc.perform(get(vehicle + "/approval-status").header("Authorization", owner))
                .andExpect(status().isOk()).andReturn();
        assertEquals("Replace RC", objectMapper.readTree(rejected.getResponse().getContentAsString()).path("approvalRejectionReason").asText());
        var resubmitted = mockMvc.perform(post(vehicle + "/resubmit").header("Authorization", owner))
                .andExpect(status().isOk()).andReturn();
        var pending = objectMapper.readTree(resubmitted.getResponse().getContentAsString());
        assertEquals("PENDING", pending.path("approvalStatus").asText());
        assertTrue(pending.hasNonNull("approvalSubmittedAt"));
        assertFalse(pending.hasNonNull("approvalRejectionReason"));
        assertFalse(pending.hasNonNull("approvalReviewedAt"));
        mockMvc.perform(post(vehicle + "/resubmit").header("Authorization", owner)).andExpect(status().isConflict());
        var review = mockMvc.perform(patch(decision).header("Authorization", admin).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsBytes(Map.of("approvalStatus", "UNDER_REVIEW")))).andExpect(status().isOk()).andReturn();
        assertEquals("UNDER_REVIEW", objectMapper.readTree(review.getResponse().getContentAsString()).path("approvalStatus").asText());
        mockMvc.perform(post("/api/bookings").header("Authorization", customer).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsBytes(Map.of("vehicleId", "veh-004",
                        "pickupDate", Instant.now().plus(20, ChronoUnit.DAYS).toString(),
                        "returnDate", Instant.now().plus(21, ChronoUnit.DAYS).toString())))).andExpect(status().isConflict());
        mockMvc.perform(patch(decision).header("Authorization", admin).contentType(MediaType.APPLICATION_JSON)
                .content(approve)).andExpect(status().isOk());
        mockMvc.perform(get("/api/vehicles/veh-004").header("Authorization", customer)).andExpect(status().isOk());
    }

    @Test
    @org.springframework.test.context.jdbc.Sql("/db/migration/V5__owner_document_files.sql")
    @org.springframework.test.annotation.DirtiesContext
    void ownerVehicleDocuments() throws Exception {
        String owner = "Bearer " + login("rajesh.kapoor@example.in", "DriveSphere@123");
        String admin = "Bearer " + login("aditya.menon@drivesphere.in", "DriveSphere@123");
        String other = "Bearer " + login("karan.singhania@example.in", "DriveSphere@123");
        String path = "/api/owners/own-01/vehicles/veh-001/documents";
        var file = new org.springframework.mock.web.MockMultipartFile("file", "proof.pdf", "application/pdf", "%PDF-1.7".getBytes());
        mockMvc.perform(multipart(path.replace("veh-001", "veh-003")).file(file).param("documentType", "RC")
                .param("expiryDate", "2035-06-30").header("Authorization", owner)).andExpect(status().isForbidden());
        for (byte[] invalid : java.util.List.of("invalid".getBytes(), new byte[5242881])) {
            mockMvc.perform(multipart(path).file(new org.springframework.mock.web.MockMultipartFile("file", "fake.pdf",
                    "application/pdf", invalid)).param("documentType", "RC").param("expiryDate", "2035-06-30")
                    .header("Authorization", owner)).andExpect(status().isBadRequest());
        }
        mockMvc.perform(multipart(path).file(file).param("documentType", "PUC").param("expiryDate", "2027-02-30")
                .header("Authorization", owner)).andExpect(status().isBadRequest());
        for (String type : java.util.List.of("RC", "INSURANCE", "PUC")) {
            var saved = mockMvc.perform(multipart(path).file(file).param("documentType", type)
                    .param("expiryDate", "2035-06-30").header("Authorization", owner)).andExpect(status().isOk()).andReturn();
            String id = objectMapper.readTree(saved.getResponse().getContentAsString()).get("id").asText();
            String url = path + "/" + id;
            mockMvc.perform(get(url).header("Authorization", other)).andExpect(status().isForbidden());
            var preview = mockMvc.perform(get(url).header("Authorization", owner)).andExpect(status().isOk()).andReturn();
            assertArrayEquals(file.getBytes(), preview.getResponse().getContentAsByteArray());
            assertTrue(preview.getResponse().getHeader("Cache-Control").contains("no-store"));
            String decision = objectMapper.writeValueAsString(Map.of("status", "APPROVED"));
            mockMvc.perform(patch(url + "/verification").header("Authorization", owner)
                    .contentType(MediaType.APPLICATION_JSON).content(decision)).andExpect(status().isForbidden());
            mockMvc.perform(patch(url + "/verification").header("Authorization", admin)
                    .contentType(MediaType.APPLICATION_JSON).content(decision)).andExpect(status().isOk());
            var replaced = mockMvc.perform(multipart(path).file(file).param("documentType", type).param("replaceId", id)
                    .param("expiryDate", "2036-01-01").header("Authorization", owner)).andExpect(status().isOk()).andReturn();
            assertEquals("PENDING", objectMapper.readTree(replaced.getResponse().getContentAsString()).path("status").asText());
            mockMvc.perform(get(url).header("Authorization", admin)).andExpect(status().isNotFound());
        }
        var list = mockMvc.perform(get(path).header("Authorization", owner)).andExpect(status().isOk()).andReturn();
        assertEquals(3, objectMapper.readTree(list.getResponse().getContentAsString()).size());
        var detail = mockMvc.perform(get("/api/owners/own-01/vehicles").header("Authorization", owner)).andReturn();
        assertFalse(detail.getResponse().getContentAsString().contains("proof.pdf"));
    }

    @Test
    @org.springframework.test.context.jdbc.Sql("/db/migration/V6__vehicle_images.sql")
    @org.springframework.test.annotation.DirtiesContext
    void ownerVehicleImages() throws Exception {
        String owner = "Bearer " + login("rajesh.kapoor@example.in", "DriveSphere@123");
        String other = "Bearer " + login("karan.singhania@example.in", "DriveSphere@123");
        String path = "/api/vehicles/veh-001/images";
        var original = java.util.List.of("/images/suv.svg");
        var one = gallery(original, java.util.List.of(""));
        byte[] png = java.util.Base64.getDecoder().decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=");
        var image = new org.springframework.mock.web.MockMultipartFile("files", "car.png", "image/png", png);
        mockMvc.perform(multipart(path).file(one).file(image).header("Authorization", other))
                .andExpect(status().isForbidden());
        for (byte[] invalid : java.util.List.of(new byte[0], new byte[5 * 1024 * 1024 + 1], "fake".getBytes())) {
            mockMvc.perform(multipart(path).file(one).file(new org.springframework.mock.web.MockMultipartFile(
                    "files", "fake.png", "image/png", invalid)).header("Authorization", owner))
                    .andExpect(status().isBadRequest());
        }
        mockMvc.perform(multipart(path).file(one).file(new org.springframework.mock.web.MockMultipartFile(
                "files", "wrong.jpg", "image/jpeg", png)).header("Authorization", owner))
                .andExpect(status().isBadRequest());
        var buffer = new java.io.ByteArrayOutputStream();
        javax.imageio.ImageIO.write(new java.awt.image.BufferedImage(2, 2, java.awt.image.BufferedImage.TYPE_INT_RGB), "jpg", buffer);
        var jpg = new org.springframework.mock.web.MockMultipartFile("files", "side.jpg", "image/jpeg", buffer.toByteArray());
        var webp = new org.springframework.mock.web.MockMultipartFile("files", "rear.webp", "image/webp",
                java.util.Base64.getDecoder().decode("UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA"));
        var upload = mockMvc.perform(multipart(path).file(gallery(original, java.util.List.of("", "", "")))
                .file(image).file(jpg).file(webp).header("Authorization", owner)).andExpect(status().isOk()).andReturn();
        JsonNode urls = objectMapper.readTree(upload.getResponse().getContentAsString());
        String first = urls.get(0).asText();
        String second = urls.get(1).asText();
        String third = urls.get(2).asText();
        assertArrayEquals(webp.getBytes(), mockMvc.perform(get("/api" + third)).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsByteArray());
        assertArrayEquals(png, mockMvc.perform(get("/api" + first)).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsByteArray());
        mockMvc.perform(multipart(path).file(gallery(java.util.List.of(first, second, third), java.util.List.of(second, first)))
                .header("Authorization", owner)).andExpect(status().isOk());
        var detail = mockMvc.perform(get("/api/vehicles/veh-001")).andExpect(status().isOk()).andReturn();
        assertEquals(second, objectMapper.readTree(detail.getResponse().getContentAsString()).path("images").get(0).asText());
        mockMvc.perform(multipart(path).file(gallery(java.util.List.of(second, first), java.util.List.of(first)))
                .header("Authorization", owner)).andExpect(status().isOk());
        mockMvc.perform(get("/api" + second)).andExpect(status().isNotFound());
    }

    @Test
    void ownerVehicleArchival(@Autowired com.drivesphere.finance.repository.PaymentRepository payments) throws Exception {
        String owner = "Bearer " + login("rajesh.kapoor@example.in", "DriveSphere@123");
        String second = "Bearer " + login("karan.singhania@example.in", "DriveSphere@123");
        String customer = "Bearer " + login("aarav.sharma@example.in", "DriveSphere@123");
        String fleet = "/api/owners/own-01/vehicles/";
        String archive = objectMapper.writeValueAsString(Map.of("archived", true));
        String restore = objectMapper.writeValueAsString(Map.of("archived", false));
        for (String id : java.util.List.of("veh-001", "veh-002")) {
            mockMvc.perform(patch(fleet + id + "/archive").header("Authorization", owner)
                    .contentType(MediaType.APPLICATION_JSON).content(archive)).andExpect(status().isConflict());
        }
        mockMvc.perform(put(fleet + "veh-001").header("Authorization", owner)
                .contentType(MediaType.APPLICATION_JSON).content(archive)).andExpect(status().isConflict());
        String url = "/api/owners/own-02/vehicles/veh-003/archive";
        for (String body : java.util.List.of(archive, restore)) {
            mockMvc.perform(patch(url).header("Authorization", owner)
                    .contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isForbidden());
        }
        var history = mockMvc.perform(get("/api/bookings").header("Authorization", second))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertTrue(history.contains("bkg-003"));
        var amount = payments.findById("pay-003").orElseThrow().getAmount();
        mockMvc.perform(patch(url).header("Authorization", second)
                .contentType(MediaType.APPLICATION_JSON).content(archive)).andExpect(status().isOk());
        String vehicle = "/api/vehicles/veh-003";
        mockMvc.perform(get(vehicle).header("Authorization", customer)).andExpect(status().isNotFound());
        var catalog = mockMvc.perform(get("/api/vehicles").header("Authorization", customer))
                .andExpect(status().isOk()).andReturn();
        assertFalse(catalog.getResponse().getContentAsString().contains("veh-003"));
        mockMvc.perform(post("/api/bookings").header("Authorization", customer)
                .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsBytes(Map.of(
                        "vehicleId", "veh-003", "pickupDate", Instant.now().plus(10, ChronoUnit.DAYS).toString(),
                        "returnDate", Instant.now().plus(12, ChronoUnit.DAYS).toString())))).andExpect(status().isConflict());
        assertEquals(history, mockMvc.perform(get("/api/bookings").header("Authorization", second))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        assertEquals(amount, payments.findById("pay-003").orElseThrow().getAmount());
        mockMvc.perform(patch(url).header("Authorization", second)
                .contentType(MediaType.APPLICATION_JSON).content(restore)).andExpect(status().isOk());
        mockMvc.perform(get(vehicle).header("Authorization", customer)).andExpect(status().isOk());
    }

    @Test
    @org.springframework.transaction.annotation.Transactional
    void ownerVehicleEditing() throws Exception {
        String token = "Bearer " + login("rajesh.kapoor@example.in", "DriveSphere@123");
        String path = "/api/owners/own-01/vehicles/";
        String url = path + "veh-001";
        mockMvc.perform(put(path + "veh-003").header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isForbidden());
        mockMvc.perform(put(url).header("Authorization", token).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsBytes(Map.of("registrationNumber", "ka 01ds1002"))))
                .andExpect(status().isConflict());
        for (var invalid : java.util.List.of(Map.of("year", "bad"), Map.of("pricing", Map.of("dailyRate", 0)),
                Map.of("registrationDate", "2039-01-01"), Map.of("fuelType", "bad"))) {
            mockMvc.perform(put(url).header("Authorization", token).contentType(MediaType.APPLICATION_JSON)
                    .content(objectMapper.writeValueAsBytes(invalid))).andExpect(status().isBadRequest());
        }
        var before = mockMvc.perform(get("/api/bookings").header("Authorization", token))
                .andExpect(status().isOk()).andReturn();
        assertTrue(before.getResponse().getContentAsString().contains("bkg-001"));
        var rate = mockMvc.perform(put(url).header("Authorization", token).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsBytes(Map.of("pricing", Map.of("dailyRate", 3210),
                        "registrationNumber", "ka01ds1001")))).andExpect(status().isOk()).andReturn();
        JsonNode saved = objectMapper.readTree(rate.getResponse().getContentAsString());
        assertEquals("APPROVED", saved.path("approvalStatus").asText());
        assertEquals(3210, saved.path("pricing").path("dailyRate").asInt());
        var changed = mockMvc.perform(put(url).header("Authorization", token).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsBytes(Map.of("model", "Creta Plus", "approvalStatus", "APPROVED"))))
                .andExpect(status().isOk()).andReturn();
        JsonNode result = objectMapper.readTree(changed.getResponse().getContentAsString());
        assertEquals("PENDING_APPROVAL", result.path("status").asText());
        assertEquals("PENDING", result.path("approvalStatus").asText());
        var after = mockMvc.perform(get("/api/bookings").header("Authorization", token))
                .andExpect(status().isOk()).andReturn();
        assertEquals(objectMapper.readTree(before.getResponse().getContentAsString()),
                objectMapper.readTree(after.getResponse().getContentAsString()));
    }

    @Test
    void ownerVehicleRegistration() throws Exception {
        String token = "Bearer " + login("rajesh.kapoor@example.in", "DriveSphere@123");
        Map<String, Object> body = new java.util.HashMap<>(Map.of(
                "brand", "Toyota", "model", "Hyryder", "registrationNumber", "ka 05-zz 1234",
                "year", 2024, "category", "SUV", "fuelType", "HYBRID", "transmission", "AUTOMATIC",
                "seatingCapacity", 5, "pricing", Map.of("dailyRate", 2500)));
        body.put("ownerId", "own-02");
        body.put("status", "AVAILABLE");
        body.put("approvalStatus", "APPROVED");
        for (var invalid : Map.of("year", "bad", "brand", " ", "model", "", "category", "BAD",
                "fuelType", "BAD", "transmission", "BAD", "seatingCapacity", 0, "registrationNumber", "----",
                "pricing", Map.of("dailyRate", -1)).entrySet()) {
            var bad = new java.util.HashMap<>(body);
            bad.put(invalid.getKey(), invalid.getValue());
            mockMvc.perform(post("/api/vehicles").header("Authorization", token)
                    .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsBytes(bad)))
                    .andExpect(status().isBadRequest());
        }
        var created = mockMvc.perform(post("/api/vehicles").header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsBytes(body)))
                .andExpect(status().isOk()).andReturn();
        JsonNode vehicle = objectMapper.readTree(created.getResponse().getContentAsString());
        assertEquals("own-01", vehicle.path("ownerId").asText());
        assertEquals("PENDING_APPROVAL", vehicle.path("status").asText());
        assertEquals("PENDING", vehicle.path("approvalStatus").asText());
        var fleet = mockMvc.perform(get("/api/owners/own-01/vehicles").header("Authorization", token))
                .andExpect(status().isOk()).andReturn();
        assertTrue(fleet.getResponse().getContentAsString().contains(vehicle.get("id").asText()));
        body.put("registrationNumber", "KA05ZZ1234");
        mockMvc.perform(post("/api/vehicles").header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsBytes(body)))
                .andExpect(status().isConflict());
    }

    @Test
    @org.springframework.test.context.jdbc.Sql("/db/migration/V5__owner_document_files.sql")
    @org.springframework.test.context.jdbc.Sql(statements = "DROP TABLE owner_document_files", executionPhase = org.springframework.test.context.jdbc.Sql.ExecutionPhase.AFTER_TEST_METHOD)
    void ownerDocuments() throws Exception {
        String owner = "Bearer " + login("rajesh.kapoor@example.in", "DriveSphere@123");
        String admin = "Bearer " + login("aditya.menon@drivesphere.in", "DriveSphere@123");
        String path = "/api/owners/own-01/documents";
        var pdf = new org.springframework.mock.web.MockMultipartFile("file", "pan.pdf", "application/pdf", "%PDF-1.7".getBytes());
        var fake = new org.springframework.mock.web.MockMultipartFile("file", "pan.pdf", "application/pdf", "invalid".getBytes());
        mockMvc.perform(multipart(path).file(fake).param("category", "IDENTITY").param("documentType", "PAN Card")
                .header("Authorization", owner)).andExpect(status().isBadRequest());
        var oversized = new org.springframework.mock.web.MockMultipartFile("file", "pan.pdf", "application/pdf",
                new byte[5 * 1024 * 1024 + 1]);
        mockMvc.perform(multipart(path).file(oversized).param("category", "IDENTITY").param("documentType", "PAN Card")
                .header("Authorization", owner)).andExpect(status().isBadRequest());
        mockMvc.perform(get(path).header("Authorization", "Bearer " + login("aarav.sharma@example.in", "DriveSphere@123")))
                .andExpect(status().isForbidden());
        var result = mockMvc.perform(multipart(path).file(pdf).param("category", "IDENTITY").param("documentType", "PAN Card")
                .header("Authorization", owner)).andExpect(status().isOk()).andReturn();
        String id = objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asText();
        String url = path + "/" + id;
        mockMvc.perform(get(url.replace("own-01", "own-02")).header("Authorization", owner)).andExpect(status().isForbidden());
        var download = mockMvc.perform(get(url).header("Authorization", admin)).andExpect(status().isOk()).andReturn();
        assertArrayEquals(pdf.getBytes(), download.getResponse().getContentAsByteArray());
        String review = objectMapper.writeValueAsString(Map.of("status", "APPROVED", "uploadedAt",
                objectMapper.readTree(result.getResponse().getContentAsString()).get("uploadedAt").asText()));
        mockMvc.perform(patch(url + "/verification").header("Authorization", owner)
                .contentType(MediaType.APPLICATION_JSON).content(review)).andExpect(status().isForbidden());
        mockMvc.perform(patch(url + "/verification").header("Authorization", admin)
                .contentType(MediaType.APPLICATION_JSON).content(review)).andExpect(status().isOk());
        var jpg = new org.springframework.mock.web.MockMultipartFile("file", "pan.jpg", "image/jpeg",
                java.util.HexFormat.of().parseHex("ffd8ffe0ffd9"));
        var replaced = mockMvc.perform(multipart(url).file(jpg).param("category", "IDENTITY").param("documentType", "PAN Card")
                .header("Authorization", owner)).andExpect(status().isOk()).andReturn();
        assertEquals("PENDING", objectMapper.readTree(replaced.getResponse().getContentAsString()).get("status").asText());
        mockMvc.perform(patch(url + "/verification").header("Authorization", admin)
                .contentType(MediaType.APPLICATION_JSON).content(review)).andExpect(status().isConflict());
        assertArrayEquals(jpg.getBytes(), mockMvc.perform(get(url).header("Authorization", owner))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray());
        mockMvc.perform(delete(url).header("Authorization", owner)).andExpect(status().is2xxSuccessful());
        mockMvc.perform(get(url).header("Authorization", admin)).andExpect(status().isNotFound());
    }

    @Test
    void rbacAndOwnershipChecksAreEnforced() throws Exception {
        String customerToken = login("aarav.sharma@example.in", "DriveSphere@123");
        String otherCustomerToken = login("priya.nair@example.in", "DriveSphere@123");
        String ownerToken = login("rajesh.kapoor@example.in", "DriveSphere@123");

        mockMvc.perform(get("/api/admin/audit-logs")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/operations/pickups")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/owners/own-02/profile")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isForbidden());

        // Create a fresh booking as Aarav and verify Priya cannot pay or cancel it
        String pickup = Instant.now().plus(25, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS).toString();
        String ret = Instant.now().plus(27, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS).toString();

        MvcResult createRes = mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "vehicleId", "veh-002",
                                "pickupDate", pickup,
                                "returnDate", ret,
                                "durationType", "DAILY",
                                "insurancePlan", "STANDARD"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        String bookingId = objectMapper.readTree(createRes.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(post("/api/bookings/" + bookingId + "/cancel")
                        .header("Authorization", "Bearer " + otherCustomerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("reason", "Unauthorized attempt"))))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/payments")
                        .header("Authorization", "Bearer " + otherCustomerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "bookingId", bookingId,
                                "type", "RENTAL_PAYMENT",
                                "method", "UPI"
                        ))))
                .andExpect(status().isForbidden());
    }

    @Test
    void fullEndToEndRentalLifecycleAndLoyaltyAndReviews() throws Exception {
        String customerToken = login("aarav.sharma@example.in", "DriveSphere@123");
        String ownerToken = login("rajesh.kapoor@example.in", "DriveSphere@123");
        String opsToken = login("rohan.verma@drivesphere.in", "DriveSphere@123");
        String finToken = login("ananya.bose@drivesphere.in", "DriveSphere@123");
        String adminToken = login("aditya.menon@drivesphere.in", "DriveSphere@123");

        // 1. Register new owner vehicle & verify admin approval exposes it in catalog
        MvcResult createVeh = mockMvc.perform(post("/api/vehicles")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.ofEntries(
                                Map.entry("name", "Kia Seltos GT Line"),
                                Map.entry("brand", "Kia"),
                                Map.entry("model", "Seltos"),
                                Map.entry("year", 2026),
                                Map.entry("category", "SUV"),
                                Map.entry("fuelType", "PETROL"),
                                Map.entry("transmission", "AUTOMATIC"),
                                Map.entry("seatingCapacity", 5),
                                Map.entry("registrationNumber", "KA-05-DS-7788"),
                                Map.entry("branchId", "br-blr"),
                                Map.entry("city", "Bengaluru"),
                                Map.entry("locationName", "Indiranagar Hub, Bengaluru"),
                                Map.entry("pricing", Map.of(
                                        "hourlyRate", 400,
                                        "dailyRate", 3400,
                                        "weeklyRate", 20000,
                                        "monthlyRate", 72000,
                                        "securityDeposit", 5000
                                ))
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        String vehicleId = objectMapper.readTree(createVeh.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(patch("/api/admin/vehicles/" + vehicleId + "/approval")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("approvalStatus", "APPROVED"))))
                .andExpect(status().isOk());

        // 2. Pricing quote & Booking creation + Concurrent Overlap Check
        String pickup = Instant.now().plus(40, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS).toString();
        String ret = Instant.now().plus(43, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS).toString();

        mockMvc.perform(post("/api/pricing/calculate")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "vehicleId", vehicleId,
                                "pickupDate", pickup,
                                "returnDate", ret,
                                "durationType", "DAILY",
                                "insurancePlan", "BASIC"
                        ))))
                .andExpect(status().isOk());

        MvcResult createdBookingRes = mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "vehicleId", vehicleId,
                                "pickupDate", pickup,
                                "returnDate", ret,
                                "durationType", "DAILY",
                                "insurancePlan", "BASIC"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode createdBooking = objectMapper.readTree(createdBookingRes.getResponse().getContentAsString());
        String bookingId = createdBooking.get("id").asText();
        String otpCode = createdBooking.get("otpCode").asText();
        assertEquals("PENDING", createdBooking.get("status").asText());

        // Overlapping booking on the same vehicle must fail with 409 CONFLICT
        mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "vehicleId", vehicleId,
                                "pickupDate", pickup,
                                "returnDate", ret,
                                "durationType", "DAILY"
                        ))))
                .andExpect(status().isConflict());

        // 3. Owner approves booking -> CONFIRMED
        mockMvc.perform(post("/api/bookings/" + bookingId + "/approve")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk());

        // 4. Customer completes sandbox payment with idempotency
        String idemKey = "e2e-pay-" + bookingId;
        MvcResult pay1 = mockMvc.perform(post("/api/payments")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "bookingId", bookingId,
                                "type", "RENTAL_PAYMENT",
                                "method", "UPI",
                                "idempotencyKey", idemKey
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        String payId1 = objectMapper.readTree(pay1.getResponse().getContentAsString()).get("id").asText();

        // Same idempotency key returns identical payment without creating duplicate
        MvcResult pay2 = mockMvc.perform(post("/api/payments")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "bookingId", bookingId,
                                "type", "RENTAL_PAYMENT",
                                "method", "UPI",
                                "idempotencyKey", idemKey
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        assertEquals(payId1, objectMapper.readTree(pay2.getResponse().getContentAsString()).get("id").asText());

        // Different key while already PAID is rejected (409)
        mockMvc.perform(post("/api/payments")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "bookingId", bookingId,
                                "type", "RENTAL_PAYMENT",
                                "method", "UPI",
                                "idempotencyKey", "new-key-" + bookingId
                        ))))
                .andExpect(status().isConflict());

        // 5. Pickup handover -> ACTIVE
        mockMvc.perform(post("/api/bookings/" + bookingId + "/pickup")
                        .header("Authorization", "Bearer " + opsToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "otpCode", otpCode,
                                "odometerKm", 1250,
                                "fuelLevelPercent", 95,
                                "checklistPassed", true
                        ))))
                .andExpect(status().isOk());

        // 6. Extension request & approval while ACTIVE
        String extendedRet = Instant.now().plus(44, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS).toString();
        mockMvc.perform(post("/api/bookings/" + bookingId + "/extend")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "newReturnDate", extendedRet,
                                "reason", "Extended trip by 1 day"
                        ))))
                .andExpect(status().isOk());

        mockMvc.perform(patch("/api/bookings/" + bookingId + "/extend")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("approved", true))))
                .andExpect(status().isOk());

        // 7. Return -> RETURN_PENDING
        mockMvc.perform(post("/api/bookings/" + bookingId + "/return")
                        .header("Authorization", "Bearer " + opsToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "odometerKm", 1620,
                                "fuelLevelPercent", 90,
                                "checklistPassed", true,
                                "clearanceComplete", true
                        ))))
                .andExpect(status().isOk());

        // 8. Final settlement -> COMPLETED + loyalty points awarded
        MvcResult settledRes = mockMvc.perform(post("/api/settlements/" + bookingId + "/settle")
                        .header("Authorization", "Bearer " + finToken))
                .andExpect(status().isOk())
                .andReturn();
        assertEquals("COMPLETED", objectMapper.readTree(settledRes.getResponse().getContentAsString()).get("status").asText());

        // 9. Customer submits review once; duplicate review fails with 409 CONFLICT
        mockMvc.perform(post("/api/reviews")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "bookingId", bookingId,
                                "rating", 5,
                                "title", "Smooth highway cruise",
                                "comment", "Clean car and fast pickup handover."
                        ))))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/reviews")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "bookingId", bookingId,
                                "rating", 5,
                                "title", "Duplicate",
                                "comment", "Should fail"
                        ))))
                .andExpect(status().isConflict());
    }

    @Test
    void rescheduleCancelMaintenanceBlockingAndSupportNoteIsolation() throws Exception {
        String customerToken = login("aarav.sharma@example.in", "DriveSphere@123");
        String bookingMgrToken = login("priya.deshmukh@drivesphere.in", "DriveSphere@123");
        String maintToken = login("suresh.iyer@drivesphere.in", "DriveSphere@123");
        String supportToken = login("meera.joshi@drivesphere.in", "DriveSphere@123");

        // Create booking on veh-003, reschedule it, then cancel it
        String p1 = Instant.now().plus(60, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS).toString();
        String r1 = Instant.now().plus(62, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS).toString();
        MvcResult bRes = mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "vehicleId", "veh-003",
                                "pickupDate", p1,
                                "returnDate", r1,
                                "durationType", "DAILY"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        String bookingId = objectMapper.readTree(bRes.getResponse().getContentAsString()).get("id").asText();

        String p2 = Instant.now().plus(65, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS).toString();
        String r2 = Instant.now().plus(67, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS).toString();
        mockMvc.perform(post("/api/bookings/" + bookingId + "/reschedule")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "newPickupDate", p2,
                                "newReturnDate", r2,
                                "reason", "Travel dates shifted"
                        ))))
                .andExpect(status().isOk());

        mockMvc.perform(patch("/api/bookings/" + bookingId + "/reschedule")
                        .header("Authorization", "Bearer " + bookingMgrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("approved", true))))
                .andExpect(status().isOk());

        MvcResult cancelRes = mockMvc.perform(post("/api/bookings/" + bookingId + "/cancel")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("reason", "Change of plan"))))
                .andExpect(status().isOk())
                .andReturn();
        assertEquals("CANCELLED", objectMapper.readTree(cancelRes.getResponse().getContentAsString()).get("status").asText());

        // Maintenance blocks veh-004 from new bookings
        mockMvc.perform(post("/api/maintenance")
                        .header("Authorization", "Bearer " + maintToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "vehicleId", "veh-004",
                                "type", "BREAKDOWN",
                                "priority", "CRITICAL",
                                "status", "IN_PROGRESS",
                                "description", "Brake pad replacement"
                        ))))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "vehicleId", "veh-004",
                                "pickupDate", p2,
                                "returnDate", r2,
                                "durationType", "DAILY"
                        ))))
                .andExpect(status().isConflict());

        // Support ticket internal note isolation
        MvcResult tRes = mockMvc.perform(post("/api/support/tickets")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "subject", "Billing breakdown question",
                                "description", "Please clarify FASTag deposit adjustment.",
                                "category", "PAYMENT",
                                "priority", "MEDIUM"
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        String ticketId = objectMapper.readTree(tRes.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(post("/api/support/tickets/" + ticketId + "/messages")
                        .header("Authorization", "Bearer " + supportToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "message", "Internal audit note: verify toll gateway log",
                                "isInternal", true
                        ))))
                .andExpect(status().isOk());

        MvcResult custView = mockMvc.perform(get("/api/support/tickets/" + ticketId)
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isOk())
                .andReturn();
        assertFalse(custView.getResponse().getContentAsString().contains("Internal audit note"));

        MvcResult agentView = mockMvc.perform(get("/api/support/tickets/" + ticketId)
                        .header("Authorization", "Bearer " + supportToken))
                .andExpect(status().isOk())
                .andReturn();
        assertTrue(agentView.getResponse().getContentAsString().contains("Internal audit note"));
    }

    @Test
    void ownerProfileValidationAuthorizationAndPersistence() throws Exception {
        String ownerToken = login("rajesh.kapoor@example.in", "DriveSphere@123");
        String customerToken = login("aarav.sharma@example.in", "DriveSphere@123");

        // Customer must be blocked from owner profile endpoint
        mockMvc.perform(get("/api/owners/me/profile")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden());

        // Owner cannot update another owner's profile
        mockMvc.perform(put("/api/owners/own-02/profile")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Tampered"))))
                .andExpect(status().isForbidden());

        // Validation rejects invalid email and blank businessName
        mockMvc.perform(put("/api/owners/me/profile")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Rajesh Kapoor",
                                "email", "not-an-email",
                                "businessName", ""
                        ))))
                .andExpect(status().isBadRequest());

        // Valid update persists name, email, phone, businessName & businessAddress
        mockMvc.perform(put("/api/owners/me/profile")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Rajesh K. Fleet",
                                "email", "rajesh.kapoor.updated@example.in",
                                "phone", "+91 9820120099",
                                "businessName", "Kapoor Premium Mobility",
                                "businessAddress", "18 Indiranagar 100ft Rd",
                                "city", "Bengaluru",
                                "state", "Karnataka",
                                "pinCode", "560038"
                        ))))
                .andExpect(status().isOk());

        MvcResult fetched = mockMvc.perform(get("/api/owners/me/profile")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode profile = objectMapper.readTree(fetched.getResponse().getContentAsString());
        assertEquals("Rajesh K. Fleet", profile.get("name").asText());
        assertEquals("rajesh.kapoor.updated@example.in", profile.get("email").asText());
        assertEquals("Kapoor Premium Mobility", profile.get("businessName").asText());
        assertEquals("18 Indiranagar 100ft Rd", profile.get("businessAddress").asText());
    }

    @Test
    void ownerOnboardingWorkflowAndSelfApprovalPrevention() throws Exception {
        String ownerToken = login("rajesh.kapoor@example.in", "DriveSphere@123");
        String adminToken = login("aditya.menon@drivesphere.in", "DriveSphere@123");

        // Owner cannot update another owner's onboarding draft
        mockMvc.perform(put("/api/owners/own-02/onboarding")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("currentStep", 1))))
                .andExpect(status().isForbidden());

        // Self-approval attempt via draft or submit must return 403 Forbidden
        mockMvc.perform(put("/api/owners/own-01/onboarding")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("status", "APPROVED"))))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/owners/own-01/onboarding/submit")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "status", "APPROVED",
                                "declarationAccepted", true,
                                "businessName", "Kapoor Fleet",
                                "businessAddress", "18 Indiranagar"
                        ))))
                .andExpect(status().isForbidden());

        // Save valid draft then submit onboarding for admin verification
        mockMvc.perform(put("/api/owners/own-01/onboarding")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "currentStep", 2,
                                "status", "IN_PROGRESS",
                                "businessName", "Kapoor Mobility Hub"
                        ))))
                .andExpect(status().isOk());

        MvcResult submitRes = mockMvc.perform(post("/api/owners/own-01/onboarding/submit")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Rajesh Kapoor",
                                "phone", "+91 9820120001",
                                "businessName", "Kapoor Mobility Hub",
                                "businessAddress", "18 Indiranagar 100ft Rd",
                                "city", "Bengaluru",
                                "state", "Karnataka",
                                "pinCode", "560038",
                                "declarationAccepted", true
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        assertEquals("SUBMITTED", objectMapper.readTree(submitRes.getResponse().getContentAsString()).get("status").asText());

        String decision = "/api/admin/owners/own-01/verify";
        String rejection = objectMapper.writeValueAsString(Map.of("verificationStatus", "REJECTED", "reason", "Update GST"));
        mockMvc.perform(patch(decision).header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON).content(rejection)).andExpect(status().isForbidden());
        mockMvc.perform(patch(decision).header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON).content(rejection)).andExpect(status().isOk());
        String verification = "/api/owners/me/verification-status";
        var rejected = mockMvc.perform(get(verification).header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk()).andReturn();
        JsonNode record = objectMapper.readTree(rejected.getResponse().getContentAsString());
        assertEquals("REJECTED", record.path("verificationStatus").asText());
        assertEquals("Update GST", record.path("verificationRejectionReason").asText());
        mockMvc.perform(post("/api/owners/own-01/onboarding/submit").header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON).content(submitRes.getResponse().getContentAsString()))
                .andExpect(status().isOk());
        var pending = mockMvc.perform(get(verification).header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk()).andReturn();
        JsonNode updated = objectMapper.readTree(pending.getResponse().getContentAsString());
        assertEquals("PENDING", updated.path("verificationStatus").asText());
        assertFalse(updated.hasNonNull("verificationRejectionReason"));
        assertEquals("SUBMITTED", updated.path("onboarding").path("status").asText());
        assertTrue(updated.path("onboarding").hasNonNull("submittedAt"));

        // Admin approves owner -> onboarding status reflects APPROVED
        mockMvc.perform(patch("/api/admin/owners/own-01/verify")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("verificationStatus", "VERIFIED"))))
                .andExpect(status().isOk());

        MvcResult obAfter = mockMvc.perform(get("/api/owners/me/onboarding")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andReturn();
        assertEquals("APPROVED", objectMapper.readTree(obAfter.getResponse().getContentAsString()).path("draft").path("status").asText());
    }
}
