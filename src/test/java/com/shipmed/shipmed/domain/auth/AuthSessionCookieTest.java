package com.shipmed.shipmed.domain.auth;

import com.shipmed.shipmed.TestcontainersConfiguration;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import static org.assertj.core.api.Assertions.assertThat;

// MockMvc는 세션 쿠키를 응답에 쓰지 않으므로 실제 서버로 확인한다.
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class AuthSessionCookieTest {

	@LocalServerPort
	private int port;

	@Value("${shipmed.initial-admin.login-id}")
	private String loginId;

	@Value("${shipmed.initial-admin.password}")
	private String password;

	private final HttpClient client = HttpClient.newHttpClient();

	@Test
	@DisplayName("로그인은 세션 쿠키를 발급하고, 로그아웃하면 그 쿠키로 접근할 수 없다")
	void givenLogin_whenLogoutWithCookie_thenCookieNoLongerWorks() throws Exception {
		// 쓰기 요청은 CSRF 토큰이 필요하다. 첫 GET 응답의 쿠키를 헤더에 담는다.
		String token = cookieValue(send(request("/api/auth/me").GET()), "XSRF-TOKEN");

		String body = "{\"loginId\":\"%s\",\"password\":\"%s\"}".formatted(loginId, password);
		HttpResponse<String> login = send(request("/api/auth/login")
				.header("Content-Type", "application/json")
				.header("Cookie", "XSRF-TOKEN=" + token)
				.header("X-XSRF-TOKEN", token)
				.POST(HttpRequest.BodyPublishers.ofString(body)));

		assertThat(login.statusCode()).isEqualTo(200);
		String session = "JSESSIONID=" + cookieValue(login, "JSESSIONID");
		String newToken = cookieValue(login, "XSRF-TOKEN");

		assertThat(send(request("/api/ships").header("Cookie", session).GET()).statusCode()).isEqualTo(200);
		assertThat(send(request("/api/auth/logout")
				.header("Cookie", session + "; XSRF-TOKEN=" + newToken)
				.header("X-XSRF-TOKEN", newToken)
				.POST(HttpRequest.BodyPublishers.noBody())).statusCode()).isEqualTo(200);
		assertThat(send(request("/api/ships").header("Cookie", session).GET()).statusCode()).isEqualTo(401);
	}

	@Test
	@DisplayName("로그아웃 응답의 새 CSRF 토큰으로 바로 다시 로그인할 수 있다")
	void givenLogout_whenLoginWithTokenFromLogout_thenOk() throws Exception {
		String token = cookieValue(send(request("/api/auth/me").GET()), "XSRF-TOKEN");
		HttpResponse<String> login = login(token);
		String session = "JSESSIONID=" + cookieValue(login, "JSESSIONID");
		String loginToken = cookieValue(login, "XSRF-TOKEN");

		HttpResponse<String> logout = send(request("/api/auth/logout")
				.header("Cookie", session + "; XSRF-TOKEN=" + loginToken)
				.header("X-XSRF-TOKEN", loginToken)
				.POST(HttpRequest.BodyPublishers.noBody()));
		String logoutToken = cookieValue(logout, "XSRF-TOKEN");

		assertThat(login(logoutToken).statusCode()).isEqualTo(200);
	}

	private HttpResponse<String> login(String token) throws IOException, InterruptedException {
		String body = "{\"loginId\":\"%s\",\"password\":\"%s\"}".formatted(loginId, password);
		return send(request("/api/auth/login")
				.header("Content-Type", "application/json")
				.header("Cookie", "XSRF-TOKEN=" + token)
				.header("X-XSRF-TOKEN", token)
				.POST(HttpRequest.BodyPublishers.ofString(body)));
	}

	// Set-Cookie 중 이름이 같고 값이 있는 마지막 쿠키의 값. 로그인 응답에는 기존 CSRF 토큰을 지우는 빈 쿠키도 있다.
	private String cookieValue(HttpResponse<String> response, String name) {
		return response.headers().allValues("Set-Cookie").stream()
				.map(header -> header.split(";")[0])
				.filter(cookie -> cookie.startsWith(name + "=") && cookie.length() > name.length() + 1)
				.map(cookie -> cookie.substring(name.length() + 1))
				.reduce((first, second) -> second)
				.orElseThrow();
	}

	private HttpRequest.Builder request(String path) {
		return HttpRequest.newBuilder(URI.create("http://localhost:" + port + path));
	}

	private HttpResponse<String> send(HttpRequest.Builder builder) throws IOException, InterruptedException {
		return client.send(builder.build(), HttpResponse.BodyHandlers.ofString());
	}
}
