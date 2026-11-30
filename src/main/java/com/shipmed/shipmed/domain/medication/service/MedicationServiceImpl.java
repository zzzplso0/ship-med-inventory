package com.shipmed.shipmed.domain.medication.service;

import com.shipmed.shipmed.domain.medication.dto.MedicationMapper;
import com.shipmed.shipmed.domain.medication.dto.request.MedicationCreateRequest;
import com.shipmed.shipmed.domain.medication.dto.response.MedicationDto;
import com.shipmed.shipmed.domain.medication.entity.Medication;
import com.shipmed.shipmed.domain.medication.repository.MedicationRepository;
import com.shipmed.shipmed.global.request.IdCursor;
import com.shipmed.shipmed.global.response.CursorResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Transactional(readOnly = true)
@RequiredArgsConstructor
@Service
public class MedicationServiceImpl implements MedicationService {

    private final MedicationRepository medicationRepository;
    private final MedicationMapper medicationMapper;

    @Transactional
    @Override
    public MedicationDto create(MedicationCreateRequest medicationCreateRequest) {
        Medication medication = new Medication(
                medicationCreateRequest.name(),
                medicationCreateRequest.category(),
                medicationCreateRequest.unit()
        );

        Medication savedMedication = medicationRepository.save(medication);

        return medicationMapper.toDto(savedMedication);
    }

    @Override
    public CursorResponse<MedicationDto> getAllMedications(IdCursor after, int size) {
        Long standard = (after == null) ? 0L : after.id();

        List<Medication> medications = medicationRepository.findByIdGreaterThanOrderByIdAsc(standard, Limit.of(size + 1));

        return CursorResponse.of(medications, size, medication -> new IdCursor(medication.getId())).map(medicationMapper::toDto);
    }
}
