package com.inventory.dynamic.repository;

import com.inventory.dynamic.entity.Product;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProductRepository extends JpaRepository<Product, Integer> { }
