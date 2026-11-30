package com.shipmed.shipmed.domain.medication.service;

import com.shipmed.shipmed.domain.medication.dto.request.MedicationCreateRequest;
import com.shipmed.shipmed.domain.medication.dto.response.MedicationDto;
import com.shipmed.shipmed.global.request.IdCursor;
import com.shipmed.shipmed.global.response.CursorResponse;

public interface MedicationService {

    MedicationDto create(MedicationCreateRequest medicationCreateRequest);
    CursorResponse<MedicationDto> getAllMedications(IdCursor after, int size);
}
