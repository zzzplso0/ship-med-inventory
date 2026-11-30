package com.shipmed.shipmed.domain.user.repository;

import com.shipmed.shipmed.domain.user.entity.Role;
import com.shipmed.shipmed.domain.user.entity.User;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {

    boolean existsByRole(Role role);
    boolean existsByEmail(String email);
    boolean existsByLoginId(String loginId);

    Optional<User> findByLoginId(String loginId);

    List<User> findByRoleAndShipIdIn(Role role, Collection<Long> ids);
    List<User> findByIdGreaterThanOrderByIdAsc(Long id, Limit limit);
}
