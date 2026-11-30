package com.shipmed.shipmed.global.request;

import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import static org.assertj.core.api.Assertions.assertThat;

class CursorQueryTest {

	private final Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

	@Test
	@DisplayName("빈 커서는 null로, 생략한 size는 기본값으로 바꾼다")
	void givenBlankCursorAndNullSize_whenCreate_thenNormalizes() {
		CursorQuery query = new CursorQuery(" ", null);

		assertThat(query.cursor()).isNull();
		assertThat(query.size()).isEqualTo(CursorQuery.CURSOR_DEFAULT_SIZE);
	}

	@ParameterizedTest
	@ValueSource(ints = {1, 100})
	@DisplayName("size 범위의 경계값은 통과한다")
	void givenBoundarySize_whenValidate_thenNoViolation(int size) {
		assertThat(validator.validate(new CursorQuery(null, size))).isEmpty();
	}

	@ParameterizedTest
	@ValueSource(ints = {0, 101})
	@DisplayName("size 범위를 벗어나면 위반이다")
	void givenOutOfRangeSize_whenValidate_thenViolation(int size) {
		assertThat(validator.validate(new CursorQuery(null, size))).hasSize(1);
	}
}
