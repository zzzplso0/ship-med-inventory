package com.shipmed.shipmed.domain.stock.repository;

import com.shipmed.shipmed.domain.stock.entity.StockRequirement;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface StockRequirementRepository extends JpaRepository<StockRequirement, Long> {

    StockRequirement findByShipIdAndMedicationId(Long shipId, Long medicationId);

    @Query(value = """
        SELECT r
        FROM StockRequirement r
        JOIN FETCH r.medication
        WHERE r.ship.id = :shipId
            AND r.id > :afterId
        ORDER BY r.id
    """)
    List<StockRequirement> findAllByShip(@Param("shipId") Long shipId, @Param("afterId") Long afterId, Limit limit);
}
