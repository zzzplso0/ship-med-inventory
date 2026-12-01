package com.shipmed.shipmed.domain.medication.exception;

import com.shipmed.shipmed.global.exception.ErrorCode;

public class MedicationDuplicateException extends MedicationException {

    public MedicationDuplicateException() {
        super(ErrorCode.DUPLICATE_MEDICATION);
    }
}
