package com.shipmed.shipmed.domain.ship.service;

import com.shipmed.shipmed.domain.ship.dto.ShipMapper;
import com.shipmed.shipmed.domain.ship.dto.request.ShipCreateRequest;
import com.shipmed.shipmed.domain.ship.dto.response.ShipDto;
import com.shipmed.shipmed.domain.ship.entity.Ship;
import com.shipmed.shipmed.domain.ship.exception.ShipDuplicateException;
import com.shipmed.shipmed.domain.ship.repository.ShipRepository;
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
public class ShipServiceImpl implements ShipService {

    private static final String UQ_SHIP_NAME = "uq_ship_name";

    private final ShipRepository shipRepository;
    private final ShipMapper shipMapper;

    @Transactional
    @Override
    public ShipDto create(ShipCreateRequest shipCreateRequest) {
        String name = shipCreateRequest.name().strip();
        if (shipRepository.existsByNameIgnoreCase(name)) {
            throw new ShipDuplicateException();
        }

        Ship ship = new Ship(name);

        try {
            shipRepository.saveAndFlush(ship);
        } catch (DataIntegrityViolationException ex) {
            // 동시 요청이 중복 확인을 함께 통과한 경우. 다른 제약 위반은 409로 바꾸지 않는다.
            if (ex.getCause() instanceof ConstraintViolationException cause
                    && UQ_SHIP_NAME.equals(cause.getConstraintName())) {
                throw new ShipDuplicateException();
            }
            throw ex;
        }

        return shipMapper.toDto(ship);
    }

    @Override
    public CursorResponse<ShipDto> getAllShips(IdCursor after, int size) {
        Long standard = (after == null) ? 0L : after.id();

        List<Ship> ships = shipRepository.findByIdGreaterThanOrderByIdAsc(standard, Limit.of(size+1));

        return CursorResponse.of(ships, size, ship -> new IdCursor(
                ship.getId())).map(shipMapper::toDto);
    }
}
