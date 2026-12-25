package com.lamrin.EmployeeSystem.service;

import com.lamrin.EmployeeSystem.dto.EmployeeRequest;
import com.lamrin.EmployeeSystem.entity.Department;
import com.lamrin.EmployeeSystem.entity.Employee;
import com.lamrin.EmployeeSystem.repository.DepartmentRepository;
import com.lamrin.EmployeeSystem.repository.EmployeeRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.NoSuchElementException;

@Service
public class EmployeeService {

    private final EmployeeRepository employeeRepo;
    private final DepartmentRepository departmentRepo;

    public EmployeeService(EmployeeRepository employeeRepo, DepartmentRepository departmentRepo) {
        this.employeeRepo = employeeRepo;
        this.departmentRepo = departmentRepo;
    }

    @Transactional(readOnly = true)
    public List<Employee> findAll() {
        return employeeRepo.findAll();
    }

    @Transactional(readOnly = true)
    public Employee findById(int id) {
        return employeeRepo.findById(id)
                .orElseThrow(() -> new NoSuchElementException("Employee not found"));
    }

    @Transactional
    public Employee create(EmployeeRequest request) {
        validateSalary(request.getSalary());
        Department department = departmentRepo.findById(request.getDepartmentId())
                .orElseThrow(() -> new IllegalArgumentException("Please select a valid department"));

        Employee employee = new Employee(
                request.getName().trim(),
                request.getEmail().trim(),
                department,
                request.getSalary()
        );
        return employeeRepo.save(employee);
    }

    @Transactional
    public Employee update(int id, EmployeeRequest request) {
        validateSalary(request.getSalary());
        Employee employee = findById(id);
        Department department = departmentRepo.findById(request.getDepartmentId())
                .orElseThrow(() -> new IllegalArgumentException("Please select a valid department"));

        employee.setName(request.getName().trim());
        employee.setEmail(request.getEmail().trim());
        employee.setSalary(request.getSalary());
        employee.setDepartment(department);
        return employeeRepo.save(employee);
    }

    @Transactional
    public void delete(int id) {
        if (!employeeRepo.existsById(id)) {
            throw new NoSuchElementException("Employee not found");
        }
        employeeRepo.deleteById(id);
    }

    private void validateSalary(double salary) {
        if (Double.isNaN(salary) || Double.isInfinite(salary) || salary < 0) {
            throw new IllegalArgumentException("Salary must be a valid non-negative number");
        }
    }
}
