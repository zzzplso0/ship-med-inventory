package com.shipmed.shipmed.domain.ship.repository;

import com.shipmed.shipmed.domain.ship.entity.Ship;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ShipRepository extends JpaRepository<Ship, Long> {

    List<Ship> findByIdGreaterThanOrderByIdAsc(Long id, Limit limit);

    boolean existsByNameIgnoreCase(String name);
}
