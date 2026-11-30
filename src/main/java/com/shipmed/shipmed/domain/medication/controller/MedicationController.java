package com.shipmed.shipmed.domain.medication.controller;

import com.shipmed.shipmed.domain.medication.dto.request.MedicationCreateRequest;
import com.shipmed.shipmed.domain.medication.dto.response.MedicationDto;
import com.shipmed.shipmed.domain.medication.service.MedicationService;
import com.shipmed.shipmed.global.request.CursorCodec;
import com.shipmed.shipmed.global.request.CursorQuery;
import com.shipmed.shipmed.global.request.IdCursor;
import com.shipmed.shipmed.global.response.CursorResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;


@RequiredArgsConstructor
@RequestMapping("/api/medications")
@RestController
public class MedicationController {

    private final MedicationService medicationService;

    @PostMapping
    public ResponseEntity<MedicationDto> createMedication(@Valid @RequestBody MedicationCreateRequest medicationCreateRequest) {
        MedicationDto medicationDto = medicationService.create(medicationCreateRequest);

        return ResponseEntity.status(HttpStatus.CREATED).body(medicationDto);
    }

    @GetMapping
    public ResponseEntity<CursorResponse<MedicationDto>> getAllMedications(@Valid @ModelAttribute CursorQuery cursorQuery) {
        IdCursor after = CursorCodec.decode(cursorQuery.cursor(), IdCursor.class);

        return ResponseEntity.ok(medicationService.getAllMedications(after, cursorQuery.size()));
    }
}
