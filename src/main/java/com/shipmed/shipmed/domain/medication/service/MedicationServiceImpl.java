package com.shipmed.shipmed.domain.medication.service;

import com.shipmed.shipmed.domain.medication.dto.MedicationMapper;
import com.shipmed.shipmed.domain.medication.dto.request.MedicationCreateRequest;
import com.shipmed.shipmed.domain.medication.dto.response.MedicationDto;
import com.shipmed.shipmed.domain.medication.entity.Medication;
import com.shipmed.shipmed.domain.medication.exception.MedicationDuplicateException;
import com.shipmed.shipmed.domain.medication.repository.MedicationRepository;
import com.shipmed.shipmed.global.request.IdCursor;
import com.shipmed.shipmed.global.response.CursorResponse;
import lombok.RequiredArgsConstructor;
import org.hibernate.exception.ConstraintViolationException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Transactional(readOnly = true)
@RequiredArgsConstructor
@Service
public class MedicationServiceImpl implements MedicationService {

    private static final String UQ_MEDICATION_NAME_UNIT = "uq_medication_name_unit";

    private final MedicationRepository medicationRepository;
    private final MedicationMapper medicationMapper;

    @Transactional
    @Override
    public MedicationDto create(MedicationCreateRequest medicationCreateRequest) {
        String name = medicationCreateRequest.name().strip();
        String unit = medicationCreateRequest.unit().strip();
        if (medicationRepository.existsByNameIgnoreCaseAndUnitIgnoreCase(name, unit)) {
            throw new MedicationDuplicateException();
        }

        Medication medication = new Medication(
                name,
                medicationCreateRequest.category(),
                unit
        );

        try {
            medicationRepository.saveAndFlush(medication);
        } catch (DataIntegrityViolationException ex) {
            // 동시 요청이 중복 확인을 함께 통과한 경우. 다른 제약 위반은 409로 바꾸지 않는다.
            if (ex.getCause() instanceof ConstraintViolationException cause
                    && UQ_MEDICATION_NAME_UNIT.equals(cause.getConstraintName())) {
                throw new MedicationDuplicateException();
            }
            throw ex;
        }

        return medicationMapper.toDto(medication);
    }

    @Override
    public CursorResponse<MedicationDto> getAllMedications(IdCursor after, int size) {
        Long standard = (after == null) ? 0L : after.id();

        List<Medication> medications = medicationRepository.findByIdGreaterThanOrderByIdAsc(standard, Limit.of(size + 1));

        return CursorResponse.of(medications, size, medication -> new IdCursor(medication.getId())).map(medicationMapper::toDto);
    }
}
