import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import Login from "./Login";
import Registration from "./Registration";
import Dashboard from "./Dashboard";
import VerifyEmail from "./VerifyEmail";
import ComplaintHistory from "./ComplaintHistory";
import SubmitComplaint from "./SubmitComplaint";
import YourActivity from "./YourActivity";
import ForgotPassword from "./ForgotPassword";
import ResetPassword from "./ResetPassword";
import Profile from "./Profile";

import AdminLogin from "./AdminLogin";
import AdminDepartments from "./AdminDepartments";
import AdminComplaints from "./AdminComplaints";
import AdminComplaintDetail from "./AdminComplaintDetail";
import AdminUsers from "./AdminUsers";
import CrewHome from "./CrewHome";
import CrewProfile from "./CrewProfile";
import ThemeToggle from "./ThemeToggle";

function App() {
  return (
    <BrowserRouter>
     <ThemeToggle />
      <Routes>
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/submit-complaint" element={<SubmitComplaint />} />
        <Route path="/usage-limits" element={<YourActivity />} />
        <Route path="/complaints" element={<ComplaintHistory />} />
        <Route path="/" element={<Login />} />
        <Route path="/register" element={<Registration />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/profile" element={<Profile />} />

        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin" element={<AdminDepartments />} />
        <Route path="/admin/users" element={<AdminUsers />} />
        <Route path="/admin/complaints" element={<AdminComplaints />} />
        <Route path="/admin/complaint/:id" element={<AdminComplaintDetail />} />

        <Route path="/crew" element={<CrewHome />} />
        <Route path="/crew/profile" element={<CrewProfile />} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;