import React, { useState } from 'react';
import { Link, useLocation, useNavigate, Outlet } from 'react-router-dom';
import axios from 'axios';
import {
    LayoutDashboard,
    Shirt,
    ClipboardList,
    Truck,
    Menu,
    X,
    LogOut,
    Bell,
    Users
} from 'lucide-react';

const API_URL = "http://localhost:8080/api";

export default function MainLayout() {
    const [isOpen, setIsOpen] = useState(true);
    const location = useLocation();
    const navigate = useNavigate();

    const handleLogout = async () => {
        if (window.confirm("Are you sure you want to log out?")) {
            try {
                await axios.post(`${API_URL}/auth/logout`, {}, { withCredentials: true });
            } catch (err) {
                console.error("Error logging out:", err);
            } finally {
                localStorage.removeItem("userRole");
                localStorage.removeItem("userName");
                navigate("/");
            }
        }
    };

    const userRole = localStorage.getItem("userRole");

    const menuItems = [
        { path: '/Dashboard', label: 'Dashboard', icon: <LayoutDashboard size={20} /> },

        // Show Item Registration only for Admins
        ...(userRole === 'admin' ? [{ path: '/ItemRegistration', label: 'Add Items', icon: <Shirt size={20} /> }] : []),

        { path: '/Order', label: 'Orders', icon: <ClipboardList size={20} /> },

        // Hide Delivery menu from Workers
        ...(userRole !== 'worker' ? [{ path: '/OrderDelivery', label: 'Delivery', icon: <Truck size={20} /> }] : []),

        // Show Users only for Admins
        ...(userRole === 'admin' ? [{ path: '/Users', label: 'Users', icon: <Users size={20} /> }] : []),
    ];

    return (
        <div className="flex h-screen bg-gray-100 overflow-hidden font-sans">
            {/* Sidebar */}
            <aside
                className={`bg-slate-900 text-white transition-all duration-300 shadow-xl flex flex-col z-20 ${isOpen ? "w-64" : "w-20"
                    }`}
            >
                <div className="flex items-center justify-between p-5 border-b border-slate-700 bg-slate-950">
                    <div className={`font-bold text-xl tracking-wider text-blue-400 overflow-hidden whitespace-nowrap transition-all duration-300 ${!isOpen && "w-0 opacity-0"}`}>
                        GAMMA
                    </div>
                    <button
                        onClick={() => setIsOpen(!isOpen)}
                        className="p-1 rounded hover:bg-slate-800 transition-colors"
                    >
                        {isOpen ? <X size={20} /> : <Menu size={20} />}
                    </button>
                </div>

                <nav className="flex-1 overflow-y-auto py-5">
                    <ul className="space-y-2 px-3">
                        {menuItems.map((item) => (
                            <li key={item.path}>
                                <Link
                                    to={item.path}
                                    className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 group ${location.pathname === item.path
                                        ? "bg-blue-600 text-white shadow-lg shadow-blue-500/30 font-medium"
                                        : "text-slate-400 hover:bg-slate-800 hover:text-white"
                                        }`}
                                >
                                    <span className={`${location.pathname === item.path ? "text-white" : "text-slate-400 group-hover:text-blue-400"}`}>
                                        {item.icon}
                                    </span>
                                    <span className={`transition-opacity duration-300 ${!isOpen ? "opacity-0 w-0 overflow-hidden" : "opacity-100"}`}>
                                        {item.label}
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </nav>

                <div className="p-4 border-t border-slate-800 bg-slate-950">
                    <button
                        onClick={handleLogout}
                        className={`flex items-center gap-3 w-full px-4 py-3 rounded-lg text-red-400 hover:bg-red-500/10 hover:text-red-300 transition-all duration-200`}
                        title="Logout"
                    >
                        <LogOut size={20} />
                        <span className={`transition-opacity duration-300 ${!isOpen ? "opacity-0 w-0 overflow-hidden" : "opacity-100"}`}>
                            Logout
                        </span>
                    </button>
                </div>
            </aside>

            {/* Main Content */}
            <div className="flex-1 flex flex-col h-screen overflow-hidden">
                {/* Top Header */}
                <header className="h-16 bg-white shadow-sm flex items-center justify-between px-8 z-10">
                    <h2 className="text-xl font-semibold text-gray-800">
                        {menuItems.find(i => i.path === location.pathname)?.label || "Laundry System"}
                    </h2>
                    <div className="flex items-center gap-4">
                        <button className="p-2 text-gray-400 hover:text-blue-600 transition-colors">
                            <Bell size={20} />
                        </button>
                        <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-bold text-sm">
                            A
                        </div>
                    </div>
                </header>

                {/* Page Content */}
                <main className="flex-1 overflow-y-auto p-8 bg-gray-50">
                    <Outlet />
                </main>
            </div>
        </div>
    );
}
