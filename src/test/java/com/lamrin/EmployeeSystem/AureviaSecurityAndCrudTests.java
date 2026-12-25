package com.lamrin.EmployeeSystem;

import com.lamrin.EmployeeSystem.entity.AppUser;
import com.lamrin.EmployeeSystem.entity.Department;
import com.lamrin.EmployeeSystem.entity.Employee;
import com.lamrin.EmployeeSystem.entity.Role;
import com.lamrin.EmployeeSystem.repository.AppUserRepository;
import com.lamrin.EmployeeSystem.repository.DepartmentRepository;
import com.lamrin.EmployeeSystem.repository.EmployeeRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.hamcrest.Matchers.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AureviaSecurityAndCrudTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private EmployeeRepository employeeRepository;

    @Autowired
    private DepartmentRepository departmentRepository;

    @Autowired
    private AppUserRepository appUserRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private Department engineering;
    private Employee existingEmployee;

    @BeforeEach
    void setUp() {
        employeeRepository.deleteAll();
        departmentRepository.deleteAll();
        appUserRepository.deleteAll();

        engineering = departmentRepository.save(new Department("Engineering"));
        existingEmployee = employeeRepository.save(
                new Employee("Aanya Sharma", "aanya@aurevia.local", engineering, 950000.0)
        );

        appUserRepository.save(new AppUser(
                "admin_test",
                "Test Admin",
                "admin@test.local",
                passwordEncoder.encode("StrongAdmin#123"),
                Role.ADMIN
        ));

        appUserRepository.save(new AppUser(
                "hr_test",
                "Test HR",
                "hr@test.local",
                passwordEncoder.encode("StrongHrPass#123"),
                Role.HR
        ));
    }

    @Test
    void healthEndpointIsPublicAndUp() throws Exception {
        mockMvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.application").value("AUREVIA"));
    }

    @Test
    void unauthenticatedApiRequestsReturn401() throws Exception {
        mockMvc.perform(get("/emp").accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("Unauthorized"));

        mockMvc.perform(get("/departments").accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/users").accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void unauthenticatedBrowserPageRedirectsToLogin() throws Exception {
        mockMvc.perform(get("/index.html").accept(MediaType.TEXT_HTML))
                .andExpect(status().is3xxRedirection())
                .andExpect(redirectedUrl("/login.html"));
    }

    @Test
    void loginWithValidCredentialsAndAccessWorkspace() throws Exception {
        MvcResult loginResult = mockMvc.perform(post("/api/auth/login")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                        .param("username", "admin_test")
                        .param("password", "StrongAdmin#123"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.authenticated").value(true))
                .andExpect(jsonPath("$.role").value("ADMIN"))
                .andReturn();

        MockHttpSession session = (MockHttpSession) loginResult.getRequest().getSession(false);

        mockMvc.perform(get("/api/auth/me").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("admin_test"))
                .andExpect(jsonPath("$.passwordHash").doesNotExist());

        mockMvc.perform(get("/emp").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].name").value("Aanya Sharma"));
    }

    @Test
    void loginWithInvalidPasswordReturns401() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                        .param("username", "admin_test")
                        .param("password", "WrongPassword"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Invalid username or password"));
    }

    @Test
    void adminCanPerformFullDepartmentAndEmployeeCrud() throws Exception {
        // Create department
        MvcResult deptResult = mockMvc.perform(post("/departments")
                        .with(user("admin_test").roles("ADMIN"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Design\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("Design"))
                .andReturn();

        int newDeptId = extractId(deptResult.getResponse().getContentAsString());

        // Duplicate department rejected
        mockMvc.perform(post("/departments")
                        .with(user("admin_test").roles("ADMIN"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"design\"}"))
                .andExpect(status().isBadRequest());

        // Update department
        mockMvc.perform(put("/departments/" + newDeptId)
                        .with(user("admin_test").roles("ADMIN"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Product Design\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Product Design"));

        // Create employee
        MvcResult empResult = mockMvc.perform(post("/emp")
                        .with(user("admin_test").roles("ADMIN"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Rohan Verma\",\"email\":\"rohan@aurevia.local\",\"salary\":720000,\"departmentId\":" + newDeptId + "}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("Rohan Verma"))
                .andExpect(jsonPath("$.department.name").value("Product Design"))
                .andReturn();

        int newEmpId = extractId(empResult.getResponse().getContentAsString());

        // Delete department with employee must return 409 CONFLICT
        mockMvc.perform(delete("/departments/" + newDeptId)
                        .with(user("admin_test").roles("ADMIN"))
                        .with(csrf()))
                .andExpect(status().isConflict());

        // Update employee
        mockMvc.perform(put("/emp/" + newEmpId)
                        .with(user("admin_test").roles("ADMIN"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Rohan Verma\",\"email\":\"rohan.v@aurevia.local\",\"salary\":800000,\"departmentId\":" + newDeptId + "}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.salary").value(800000.0));

        // Delete employee
        mockMvc.perform(delete("/emp/" + newEmpId)
                        .with(user("admin_test").roles("ADMIN"))
                        .with(csrf()))
                .andExpect(status().isOk());

        // Now department delete succeeds
        mockMvc.perform(delete("/departments/" + newDeptId)
                        .with(user("admin_test").roles("ADMIN"))
                        .with(csrf()))
                .andExpect(status().isOk());
    }

    @Test
    void hrRoleAuthorizationIsEnforced() throws Exception {
        // HR can read employees and departments
        mockMvc.perform(get("/emp").with(user("hr_test").roles("HR")))
                .andExpect(status().isOk());
        mockMvc.perform(get("/departments").with(user("hr_test").roles("HR")))
                .andExpect(status().isOk());

        // HR can create employee
        mockMvc.perform(post("/emp")
                        .with(user("hr_test").roles("HR"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Meera Nair\",\"email\":\"meera@aurevia.local\",\"salary\":640000,\"departmentId\":" + engineering.getId() + "}"))
                .andExpect(status().isCreated());

        // HR CANNOT delete employees, modify departments, or access user management
        mockMvc.perform(delete("/emp/" + existingEmployee.getId())
                        .with(user("hr_test").roles("HR"))
                        .with(csrf()))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/departments")
                        .with(user("hr_test").roles("HR"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Operations\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/users")
                        .with(user("hr_test").roles("HR")))
                .andExpect(status().isForbidden());
    }

    @Test
    void validationRejectsInvalidEmployeePayloadAndMissingCsrf() throws Exception {
        // Missing CSRF token rejected
        mockMvc.perform(post("/departments")
                        .with(user("admin_test").roles("ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Finance\"}"))
                .andExpect(status().isForbidden());

        // Invalid email and negative salary rejected
        mockMvc.perform(post("/emp")
                        .with(user("admin_test").roles("ADMIN"))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"\",\"email\":\"not-an-email\",\"salary\":-100,\"departmentId\":0}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.name").exists())
                .andExpect(jsonPath("$.fieldErrors.email").exists())
                .andExpect(jsonPath("$.fieldErrors.salary").exists());
    }

    private int extractId(String json) {
        return com.jayway.jsonpath.JsonPath.read(json, "$.id");
    }
}
