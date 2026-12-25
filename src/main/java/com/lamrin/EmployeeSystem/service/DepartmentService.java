package com.lamrin.EmployeeSystem.service;

import com.lamrin.EmployeeSystem.dto.DepartmentRequest;
import com.lamrin.EmployeeSystem.entity.Department;
import com.lamrin.EmployeeSystem.repository.DepartmentRepository;
import com.lamrin.EmployeeSystem.repository.EmployeeRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.NoSuchElementException;

@Service
public class DepartmentService {

    private final DepartmentRepository departmentRepo;
    private final EmployeeRepository employeeRepo;

    public DepartmentService(DepartmentRepository departmentRepo, EmployeeRepository employeeRepo) {
        this.departmentRepo = departmentRepo;
        this.employeeRepo = employeeRepo;
    }

    @Transactional(readOnly = true)
    public List<Department> findAll() {
        return departmentRepo.findAll();
    }

    @Transactional(readOnly = true)
    public Department findById(int id) {
        return departmentRepo.findById(id)
                .orElseThrow(() -> new NoSuchElementException("Department not found"));
    }

    @Transactional
    public Department create(DepartmentRequest request) {
        String name = normalizeName(request.getName());
        if (departmentRepo.existsByNameIgnoreCase(name)) {
            throw new IllegalArgumentException("Department already exists");
        }
        return departmentRepo.save(new Department(name));
    }

    @Transactional
    public Department update(int id, DepartmentRequest request) {
        Department department = findById(id);
        String name = normalizeName(request.getName());
        if (departmentRepo.existsByNameIgnoreCaseAndIdNot(name, id)) {
            throw new IllegalArgumentException("Another department with this name already exists");
        }
        department.setName(name);
        return departmentRepo.save(department);
    }

    @Transactional
    public void delete(int id) {
        if (!departmentRepo.existsById(id)) {
            throw new NoSuchElementException("Department not found");
        }
        if (employeeRepo.existsByDepartment_Id(id)) {
            throw new IllegalStateException("This department has employees. Reassign or delete those employees first.");
        }
        departmentRepo.deleteById(id);
    }

    private String normalizeName(String rawName) {
        String name = rawName == null ? "" : rawName.trim();
        if (name.isEmpty()) {
            throw new IllegalArgumentException("Department name is required");
        }
        return name;
    }
}
