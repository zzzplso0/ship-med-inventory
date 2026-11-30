package com.shipmed.shipmed.domain.stock.service;

import com.shipmed.shipmed.domain.medication.entity.Medication;
import com.shipmed.shipmed.domain.medication.exception.MedicationNotFoundException;
import com.shipmed.shipmed.domain.medication.repository.MedicationRepository;
import com.shipmed.shipmed.domain.ship.entity.Ship;
import com.shipmed.shipmed.domain.ship.exception.ShipNotFoundException;
import com.shipmed.shipmed.domain.ship.repository.ShipRepository;
import com.shipmed.shipmed.domain.stock.dto.StockLotMapper;
import com.shipmed.shipmed.domain.stock.dto.request.LotCursor;
import com.shipmed.shipmed.domain.stock.dto.request.StockLotCreateRequest;
import com.shipmed.shipmed.domain.stock.dto.request.StockLotDisposalRequest;
import com.shipmed.shipmed.domain.stock.dto.request.StockLotListQuery;
import com.shipmed.shipmed.domain.stock.dto.response.StockLotDisposalDto;
import com.shipmed.shipmed.domain.stock.dto.response.StockLotDto;
import com.shipmed.shipmed.domain.stock.dto.response.StockLotListDto;
import com.shipmed.shipmed.domain.stock.entity.LotStatus;
import com.shipmed.shipmed.domain.stock.entity.StockLot;
import com.shipmed.shipmed.domain.stock.exception.StockLotDuplicateException;
import com.shipmed.shipmed.domain.stock.exception.StockLotExpiredOnArrivalException;
import com.shipmed.shipmed.domain.stock.exception.StockLotNotFoundException;
import com.shipmed.shipmed.domain.stock.exception.StockLotReceivedAtInFutureException;
import com.shipmed.shipmed.domain.stock.repository.StockLotQueryMapper;
import com.shipmed.shipmed.domain.stock.repository.StockLotRepository;
import com.shipmed.shipmed.domain.user.entity.User;
import com.shipmed.shipmed.domain.user.repository.UserRepository;
import com.shipmed.shipmed.global.response.CursorResponse;
import lombok.RequiredArgsConstructor;
import org.hibernate.exception.ConstraintViolationException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

@Transactional(readOnly = true)
@RequiredArgsConstructor
@Service
public class StockLotServiceImpl implements StockLotService {

    private static final String UQ_LOT = "uq_lot";

    private final StockLotRepository stockLotRepository;
    private final ShipRepository shipRepository;
    private final MedicationRepository medicationRepository;
    private final UserRepository userRepository;
    private final StockLotMapper stockLotMapper;
    private final Clock clock;
    private final StockLotQueryMapper stockLotQueryMapper;

    @Transactional
    @Override
    public StockLotDto create(Long shipId, StockLotCreateRequest stockLotCreateRequest, Long userId) {
        Medication medication = medicationRepository.findById(stockLotCreateRequest.medicationId())
                .orElseThrow(MedicationNotFoundException::new);

        LocalDate today = LocalDate.now(clock);

        if (stockLotCreateRequest.expiryDate().isBefore(today)) {
            throw new StockLotExpiredOnArrivalException();
        }

        Instant now = Instant.now(clock);

        if (stockLotCreateRequest.receivedAt().isAfter(now)) {
            throw new StockLotReceivedAtInFutureException();
        }

        Ship ship = shipRepository.getReferenceById(shipId);
        User user = userRepository.getReferenceById(userId);

        StockLot stockLot = new StockLot(
                stockLotCreateRequest.lotNumber(),
                stockLotCreateRequest.quantity(),
                stockLotCreateRequest.expiryDate(),
                stockLotCreateRequest.receivedAt(),
                user,
                ship,
                medication
        );

        try {
            stockLotRepository.saveAndFlush(stockLot);
        } catch (DataIntegrityViolationException e) {
            // 같은 배·약품에 같은 로트 번호. 다른 제약 위반은 409로 바꾸지 않는다.
            if (e.getCause() instanceof ConstraintViolationException cause
                    && UQ_LOT.equals(cause.getConstraintName())) {
                throw new StockLotDuplicateException();
            }
            throw e;
        }

        return stockLotMapper.toDto(stockLot);
    }

    @Override
    public CursorResponse<StockLotListDto> getLots(Long shipId, StockLotListQuery stockLotListQuery, LotCursor after, int size) {
        boolean exists = shipRepository.existsById(shipId);

        if (!exists) {
            throw new ShipNotFoundException();
        }

        LocalDate today = LocalDate.now(clock);

        List<StockLotListDto> rows = stockLotQueryMapper.selectLots(shipId, stockLotListQuery, today, after, size + 1);

        return CursorResponse.of(rows, size, lot -> new LotCursor(lot.expiryDate(), lot.receivedAt(), lot.lotId()));
    }

    @Transactional
    @Override
    public StockLotDisposalDto discard(Long shipId, Long lotId, StockLotDisposalRequest stockLotDisposalRequest, Long userId) {
        StockLot stockLot = stockLotRepository.findByIdAndShipId(lotId, shipId)
                .orElseThrow(StockLotNotFoundException::new);

        if (stockLot.getStatus() == LotStatus.DISCARDED) {
            return stockLotMapper.toDtoDisposal(stockLot);
        }

        User user = userRepository.getReferenceById(userId);

        stockLot.discard(user, stockLotDisposalRequest.reason(), Instant.now(clock));

        return stockLotMapper.toDtoDisposal(stockLot);
    }
}
