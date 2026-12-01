package com.shipmed.shipmed.domain.medication.repository;

import com.shipmed.shipmed.domain.medication.entity.Medication;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface MedicationRepository extends JpaRepository<Medication, Long> {

    List<Medication> findByIdGreaterThanOrderByIdAsc(Long id, Limit limit);

    boolean existsByNameIgnoreCaseAndUnitIgnoreCase(String name, String unit);
}
