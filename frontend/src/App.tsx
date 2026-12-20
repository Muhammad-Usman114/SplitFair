import { BrowserRouter, Route, Routes } from "react-router-dom";

import Layout from "./components/Layout";
import Activity from "./pages/Activity";
import AddExpense from "./pages/AddExpense";
import Auth from "./pages/Auth";
import Balances from "./pages/Balances";
import Dashboard from "./pages/Dashboard";
import Friends from "./pages/Friends";
import GroupDetail from "./pages/GroupDetail";
import Groups from "./pages/Groups";
import Home from "./pages/Home";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/groups" element={<Groups />} />
          <Route path="/groups/:id" element={<GroupDetail />} />
          <Route path="/groups/:id/add-expense" element={<AddExpense />} />
          <Route path="/add-expense" element={<AddExpense />} />
          <Route path="/balances" element={<Balances />} />
          <Route path="/activity" element={<Activity />} />
          <Route path="/friends" element={<Friends />} />
          <Route path="/login" element={<Auth mode="login" />} />
          <Route path="/register" element={<Auth mode="register" />} />
          <Route path="*" element={<Home />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
