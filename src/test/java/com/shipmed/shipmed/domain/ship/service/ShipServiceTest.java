package com.shipmed.shipmed.domain.ship.service;

import com.shipmed.shipmed.domain.ship.dto.ShipMapperImpl;
import com.shipmed.shipmed.domain.ship.dto.request.ShipCreateRequest;
import com.shipmed.shipmed.domain.ship.dto.response.ShipDto;
import com.shipmed.shipmed.domain.ship.entity.Ship;
import com.shipmed.shipmed.domain.ship.exception.ShipDuplicateException;
import com.shipmed.shipmed.domain.ship.repository.ShipRepository;
import com.shipmed.shipmed.global.request.CursorCodec;
import com.shipmed.shipmed.global.request.IdCursor;
import com.shipmed.shipmed.global.response.CursorResponse;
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
import org.springframework.data.domain.Limit;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
class ShipServiceTest {

	@Mock
	private ShipRepository shipRepository;

	private ShipService shipService;

	@BeforeEach
	void setUp() {
		shipService = new ShipServiceImpl(shipRepository, new ShipMapperImpl());
	}

	@Nested
	@DisplayName("선박 등록")
	class Create {
		@Test
		@DisplayName("앞뒤 공백을 지운 이름으로 중복을 확인하고 저장한다")
		void givenNameWithSpaces_whenCreate_thenChecksAndSavesStrippedName() {
			ShipDto result = shipService.create(new ShipCreateRequest(" 선박A "));

			ArgumentCaptor<Ship> captor = ArgumentCaptor.forClass(Ship.class);
			verify(shipRepository).existsByNameIgnoreCase("선박A");
			verify(shipRepository).saveAndFlush(captor.capture());
			assertThat(captor.getValue().getName()).isEqualTo("선박A");
			assertThat(result.name()).isEqualTo("선박A");
		}

		@Test
		@DisplayName("같은 이름이 있으면 저장하지 않고 ShipDuplicateException")
		void givenExistingName_whenCreate_thenThrowsDuplicate() {
			given(shipRepository.existsByNameIgnoreCase("선박A")).willReturn(true);

			assertThatThrownBy(() -> shipService.create(new ShipCreateRequest("선박A")))
					.isInstanceOf(ShipDuplicateException.class);
			verify(shipRepository, never()).saveAndFlush(any(Ship.class));
		}

		@Test
		@DisplayName("겹친 요청이 uq_ship_name을 위반하면 ShipDuplicateException으로 바꾼다")
		void givenNameIndexViolation_whenCreate_thenThrowsDuplicate() {
			given(shipRepository.saveAndFlush(any(Ship.class))).willThrow(new DataIntegrityViolationException(
					"위반", new ConstraintViolationException("위반", null, "uq_ship_name")));

			assertThatThrownBy(() -> shipService.create(new ShipCreateRequest("선박A")))
					.isInstanceOf(ShipDuplicateException.class);
		}
	}

	@Nested
	@DisplayName("선박 목록")
	class GetAllShips {
		@Test
		@DisplayName("커서가 없으면 처음부터 size + 1개를 조회하고, 넘치면 size개와 마지막 행의 커서를 응답한다")
		void givenNoCursorAndMoreRows_whenGetAllShips_thenReturnsSizeRowsAndNextCursor() {
			given(shipRepository.findByIdGreaterThanOrderByIdAsc(0L, Limit.of(3)))
					.willReturn(List.of(ship(1L, "선박1"), ship(2L, "선박2"), ship(3L, "선박3")));

			CursorResponse<ShipDto> result = shipService.getAllShips(null, 2);

			assertThat(result.content()).containsExactly(new ShipDto(1L, "선박1"), new ShipDto(2L, "선박2"));
			assertThat(result.hasNext()).isTrue();
			assertThat(CursorCodec.decode(result.nextCursor(), IdCursor.class)).isEqualTo(new IdCursor(2L));
		}

		@Test
		@DisplayName("커서 다음부터 조회하고, 넘치지 않으면 nextCursor는 null")
		void givenCursorAndRemainingRows_whenGetAllShips_thenReturnsRowsAndNoNext() {
			given(shipRepository.findByIdGreaterThanOrderByIdAsc(2L, Limit.of(3)))
					.willReturn(List.of(ship(3L, "선박3")));

			CursorResponse<ShipDto> result = shipService.getAllShips(new IdCursor(2L), 2);

			assertThat(result.content()).containsExactly(new ShipDto(3L, "선박3"));
			assertThat(result.hasNext()).isFalse();
			assertThat(result.nextCursor()).isNull();
		}
	}

	private Ship ship(Long id, String name) {
		Ship ship = new Ship(name);
		ReflectionTestUtils.setField(ship, "id", id);
		return ship;
	}
}
