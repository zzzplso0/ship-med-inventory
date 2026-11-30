package com.shipmed.shipmed.domain.stock.service;

import com.shipmed.shipmed.domain.medication.entity.Medication;
import com.shipmed.shipmed.domain.medication.repository.MedicationRepository;
import com.shipmed.shipmed.domain.ship.entity.Ship;
import com.shipmed.shipmed.domain.ship.exception.ShipNotFoundException;
import com.shipmed.shipmed.domain.ship.repository.ShipRepository;
import com.shipmed.shipmed.domain.stock.dto.StockLotMapperImpl;
import com.shipmed.shipmed.domain.stock.dto.request.StockLotCreateRequest;
import com.shipmed.shipmed.domain.stock.dto.request.StockLotDisposalRequest;
import com.shipmed.shipmed.domain.stock.dto.request.StockLotListQuery;
import com.shipmed.shipmed.domain.stock.dto.response.StockLotDisposalDto;
import com.shipmed.shipmed.domain.stock.entity.LotStatus;
import com.shipmed.shipmed.domain.stock.entity.StockLot;
import com.shipmed.shipmed.domain.stock.exception.StockLotDuplicateException;
import com.shipmed.shipmed.domain.stock.exception.StockLotExpiredOnArrivalException;
import com.shipmed.shipmed.domain.stock.exception.StockLotNotFoundException;
import com.shipmed.shipmed.domain.stock.exception.StockLotReceivedAtInFutureException;
import com.shipmed.shipmed.domain.stock.repository.StockLotQueryMapper;
import com.shipmed.shipmed.domain.stock.repository.StockLotRepository;
import com.shipmed.shipmed.domain.user.entity.Role;
import com.shipmed.shipmed.domain.user.entity.User;
import com.shipmed.shipmed.domain.user.repository.UserRepository;
import org.hibernate.exception.ConstraintViolationException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Optional;

import static com.shipmed.shipmed.FixedClockConfiguration.FIXED_CLOCK;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

@ExtendWith(MockitoExtension.class)
class StockLotServiceTest {

	private static final Long SHIP_ID = 1L;
	private static final Long MEDICATION_ID = 2L;
	private static final Long USER_ID = 3L;
	private static final LocalDate TODAY = LocalDate.parse("2026-07-22");
	private static final Instant NOW = Instant.parse("2026-07-22T00:00:00Z");

	@Mock
	private StockLotRepository stockLotRepository;

	@Mock
	private ShipRepository shipRepository;

	@Mock
	private MedicationRepository medicationRepository;

	@Mock
	private UserRepository userRepository;

	@Mock
	private StockLotQueryMapper stockLotQueryMapper;

	private StockLotService stockLotService;

	@BeforeEach
	void setUp() {
		stockLotService = new StockLotServiceImpl(
				stockLotRepository, shipRepository, medicationRepository, userRepository,
				new StockLotMapperImpl(), FIXED_CLOCK, stockLotQueryMapper);
	}

	@Nested
	@DisplayName("재고 입고")
	class Create {

		@BeforeEach
		void setUp() {
			Medication medication = new Medication("약품", null, "정");
			ReflectionTestUtils.setField(medication, "id", MEDICATION_ID);

			given(medicationRepository.findById(MEDICATION_ID)).willReturn(Optional.of(medication));
		}
		@Test
		@DisplayName("만료일이 오늘이고 입고 시각이 현재면 입고자를 넣어 저장한다")
		void givenBoundaryDates_whenCreate_thenSavesWithReceiver() {
			User user = new User("officer_1", "officer_1@example.com", "이름", "encoded", Role.MEDICAL_OFFICER, new Ship("선박"));
			given(userRepository.getReferenceById(USER_ID)).willReturn(user);

			create(TODAY, NOW);

			ArgumentCaptor<StockLot> captor = ArgumentCaptor.forClass(StockLot.class);
			verify(stockLotRepository).saveAndFlush(captor.capture());
			assertThat(captor.getValue().getReceivedBy()).isSameAs(user);
		}

		@Test
		@DisplayName("만료일이 오늘보다 과거면 EXPIRED_ON_ARRIVAL이고 저장하지 않는다")
		void givenPastExpiryDate_whenCreate_thenThrowsExpiredOnArrival() {
			assertThatThrownBy(() -> create(TODAY.minusDays(1), NOW))
					.isInstanceOf(StockLotExpiredOnArrivalException.class);

			verify(stockLotRepository, never()).saveAndFlush(any(StockLot.class));
		}

		@Test
		@DisplayName("입고 시각이 현재보다 미래면 RECEIVED_AT_IN_FUTURE이고 저장하지 않는다")
		void givenFutureReceivedAt_whenCreate_thenThrowsReceivedAtInFuture() {
			assertThatThrownBy(() -> create(TODAY, NOW.plusSeconds(1)))
					.isInstanceOf(StockLotReceivedAtInFutureException.class);

			verify(stockLotRepository, never()).saveAndFlush(any(StockLot.class));
		}

		@Test
		@DisplayName("uq_lot 위반은 DUPLICATE_LOT으로 바꾼다")
		void givenLotViolation_whenCreate_thenThrowsDuplicateLot() {
			given(stockLotRepository.saveAndFlush(any(StockLot.class))).willThrow(violation("uq_lot"));

			assertThatThrownBy(() -> create(TODAY, NOW)).isInstanceOf(StockLotDuplicateException.class);
		}

		@Test
		@DisplayName("uq_lot 외의 제약 위반은 409로 바꾸지 않고 그대로 던진다")
		void givenOtherConstraintViolation_whenCreate_thenRethrows() {
			DataIntegrityViolationException violation = violation("tb_stock_lot_initial_quantity_check");
			given(stockLotRepository.saveAndFlush(any(StockLot.class))).willThrow(violation);

			assertThatThrownBy(() -> create(TODAY, NOW)).isSameAs(violation);
		}

		private void create(LocalDate expiryDate, Instant receivedAt) {
			stockLotService.create(SHIP_ID,
					new StockLotCreateRequest("L-001", 10, MEDICATION_ID, receivedAt, expiryDate), USER_ID);
		}

		private DataIntegrityViolationException violation(String constraintName) {
			return new DataIntegrityViolationException(
					"위반", new ConstraintViolationException("위반", null, constraintName));
		}
	}

	@Nested
	@DisplayName("로트 목록")
	class GetLots {

		@Test
		@DisplayName("선박이 없으면 SHIP_NOT_FOUND이고 목록을 조회하지 않는다")
		void givenNoShip_whenGetLots_thenThrowsShipNotFound() {
			given(shipRepository.existsById(SHIP_ID)).willReturn(false);

			assertThatThrownBy(() -> stockLotService.getLots(SHIP_ID, new StockLotListQuery(null, null), null, 20))
					.isInstanceOf(ShipNotFoundException.class);
			verifyNoInteractions(stockLotQueryMapper);
		}
	}

	@Nested
	@DisplayName("로트 폐기")
	class Discard {

		private static final Long LOT_ID = 4L;

		private StockLot lot;

		@BeforeEach
		void setUp() {
			User receiver = new User("officer_1", "officer_1@example.com", "의무사관", "encoded", Role.MEDICAL_OFFICER, new Ship("선박"));
			lot = new StockLot("L-001", 10, TODAY.plusDays(30), NOW, receiver, new Ship("선박"),
					new Medication("약품", null, "정"));
			ReflectionTestUtils.setField(lot, "id", LOT_ID);
		}

		@Test
		@DisplayName("정상 로트면 상태를 DISCARDED로 바꾸고 폐기 시각·폐기자·사유를 기록하며 잔량은 그대로다")
		void givenActiveLot_whenDiscard_thenRecordsDisposal() {
			User discarder = new User("officer_2", "officer_2@example.com", "폐기자", "encoded", Role.MEDICAL_OFFICER, new Ship("선박"));
			given(stockLotRepository.findByIdAndShipId(LOT_ID, SHIP_ID)).willReturn(Optional.of(lot));
			given(userRepository.getReferenceById(USER_ID)).willReturn(discarder);

			StockLotDisposalDto result = discard("파손");

			assertThat(result.lotId()).isEqualTo(LOT_ID);
			assertThat(result.status()).isEqualTo(LotStatus.DISCARDED);
			assertThat(result.discardedAt()).isEqualTo(NOW);
			assertThat(result.discardedBy()).isEqualTo("폐기자");
			assertThat(result.discardedReason()).isEqualTo("파손");
			assertThat(lot.getRemainingQuantity()).isEqualTo(10);
		}

		@Test
		@DisplayName("이미 폐기된 로트면 처음 폐기 결과를 돌려주고 사유·폐기자를 바꾸지 않는다")
		void givenDiscardedLot_whenDiscard_thenReturnsExistingDisposal() {
			User firstDiscarder = new User("officer_2", "officer_2@example.com", "처음 폐기자", "encoded", Role.MEDICAL_OFFICER, new Ship("선박"));
			Instant firstDiscardedAt = NOW.minusSeconds(3600);
			lot.discard(firstDiscarder, "파손", firstDiscardedAt);
			given(stockLotRepository.findByIdAndShipId(LOT_ID, SHIP_ID)).willReturn(Optional.of(lot));

			StockLotDisposalDto result = discard("다른 사유");

			assertThat(result.discardedReason()).isEqualTo("파손");
			assertThat(result.discardedBy()).isEqualTo("처음 폐기자");
			assertThat(result.discardedAt()).isEqualTo(firstDiscardedAt);
			verify(userRepository, never()).getReferenceById(anyLong());
		}

		@Test
		@DisplayName("그 선박에 없는 로트면 LOT_NOT_FOUND")
		void givenNoLot_whenDiscard_thenThrowsLotNotFound() {
			given(stockLotRepository.findByIdAndShipId(LOT_ID, SHIP_ID)).willReturn(Optional.empty());

			assertThatThrownBy(() -> discard("파손")).isInstanceOf(StockLotNotFoundException.class);
		}

		private StockLotDisposalDto discard(String reason) {
			return stockLotService.discard(SHIP_ID, LOT_ID, new StockLotDisposalRequest(reason), USER_ID);
		}
	}
}
