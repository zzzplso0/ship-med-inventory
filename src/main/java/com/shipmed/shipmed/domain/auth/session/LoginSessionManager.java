package com.shipmed.shipmed.domain.auth.session;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfAuthenticationStrategy;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.csrf.CsrfTokenRepository;
import org.springframework.stereotype.Component;

@Component
public class LoginSessionManager {

    private final SecurityContextRepository securityContextRepository = new HttpSessionSecurityContextRepository();
    private final SecurityContextLogoutHandler logoutHandler = new SecurityContextLogoutHandler();

    private final CsrfTokenRepository csrfTokenRepository;
    private final CsrfAuthenticationStrategy csrfAuthenticationStrategy;

    public LoginSessionManager(CsrfTokenRepository csrfTokenRepository) {
        this.csrfTokenRepository = csrfTokenRepository;
        this.csrfAuthenticationStrategy = new CsrfAuthenticationStrategy(csrfTokenRepository);
    }

    public void saveContext(Authentication authentication, HttpServletRequest httpServletRequest, HttpServletResponse httpServletResponse) {
        // 로그인 전 세션이 있으면 ID 교체 (세션 고정 방지)
        if (httpServletRequest.getSession(false) != null) {
            httpServletRequest.changeSessionId();
        }

        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(authentication);
        SecurityContextHolder.setContext(context);
        securityContextRepository.saveContext(context, httpServletRequest, httpServletResponse);

        // 로그인 전 CSRF 토큰을 지우고 새 토큰으로 교체
        csrfAuthenticationStrategy.onAuthentication(authentication, httpServletRequest, httpServletResponse);

        // 새 토큰도 지연 로딩이라 한 번 읽어야 로그인 응답에 쿠키가 실림
        CsrfToken csrfToken = (CsrfToken) httpServletRequest.getAttribute(CsrfToken.class.getName());
        if (csrfToken != null) {
            csrfToken.getToken();
        }
    }

    public void logout(Authentication authentication, HttpServletRequest httpServletRequest, HttpServletResponse httpServletResponse) {
        logoutHandler.logout(httpServletRequest, httpServletResponse, authentication);

        // 기존 CSRF 토큰을 지우지 않고 새 토큰으로 교체. 지우기만 하면 다음 로그인 요청이 토큰 없이 나가 403이 됨.
        CsrfToken newToken = csrfTokenRepository.generateToken(httpServletRequest);
        csrfTokenRepository.saveToken(newToken, httpServletRequest, httpServletResponse);
    }
}
