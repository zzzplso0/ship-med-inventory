package com.shipmed.shipmed.global.config;

import com.shipmed.shipmed.global.security.interceptor.ShipAccessInterceptor;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.Resource;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.ViewControllerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.servlet.resource.PathResourceResolver;

import java.io.IOException;

@RequiredArgsConstructor
@Configuration
public class WebMvcConfig implements WebMvcConfigurer {

    private final ShipAccessInterceptor shipAccessInterceptor;

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(shipAccessInterceptor).addPathPatterns("/api/ships/{shipId}/**");
    }

    // React 빌드 결과. 파일이 있으면 그 파일, 점이 없는 경로(화면 경로)는 index.html로 React 라우터가 화면을 고름.
    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        registry.addResourceHandler("/**")
                .addResourceLocations("classpath:/static/")
                .resourceChain(true)
                .addResolver(new PathResourceResolver() {
                    @Override
                    protected Resource getResource(String resourcePath, Resource location) throws IOException {
                        Resource resource = super.getResource(resourcePath, location);

                        if (resource != null || resourcePath.contains(".") || isServerPath(resourcePath)) {
                            return resource;
                        }
                        return super.getResource("index.html", location);
                    }
                });
    }

    // /는 경로가 비어 리소스 핸들러가 리졸버를 거치지 않으므로 index.html로 직접 forward.
    @Override
    public void addViewControllers(ViewControllerRegistry registry) {
        registry.addViewController("/").setViewName("forward:/index.html");
    }

    // 없는 API 경로가 index.html(200)이 아니라 JSON 404가 되도록 fallback에서 뺌. 앞의 /는 빠진 채 들어옴.
    private static boolean isServerPath(String path) {
        return path.equals("api") || path.startsWith("api/")
                || path.equals("actuator") || path.startsWith("actuator/");
    }
}
