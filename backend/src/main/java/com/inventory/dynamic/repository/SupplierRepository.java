package com.inventory.dynamic.repository;

import com.inventory.dynamic.entity.Supplier;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SupplierRepository extends JpaRepository<Supplier, Integer> { }
