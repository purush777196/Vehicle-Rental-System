package com.drivesphere.booking.controller;

import com.drivesphere.booking.service.PricingService;
import com.drivesphere.booking.service.PricingService.PriceCalculationRequest;
import com.drivesphere.booking.service.PricingService.PriceCalculationResponse;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/pricing")
public class PricingController {

    private final PricingService pricingService;

    public PricingController(PricingService pricingService) {
        this.pricingService = pricingService;
    }

    @PostMapping("/calculate")
    public PriceCalculationResponse calculate(@RequestBody PriceCalculationRequest request) {
        return pricingService.calculate(request);
    }
}
