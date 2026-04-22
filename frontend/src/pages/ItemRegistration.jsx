// src/pages/ItemRegistration.jsx
import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Edit, Trash2, Plus, X } from "lucide-react";
import axios from "axios";

// Define your backend's URL
const API_URL = "http://localhost:8080/api";

const EMPTY_FORM_STATE = {
  Items: "",
  WashAndDry: "",
  After5Days: "",
  After3Days: "",
  AfterOneDay: "",
  DryExpress: "",
  Ironing: "",
  PressingExpress: "",
  PressingNormal: "",
  InitialWeight: "",
  InitialWeightPrice: "",
  ExtraWeightPrice: "",
};

const FormInput = React.memo(({ label, name, value, onChange, type = "number" }) => (
  <div>
    <label htmlFor={name} className="block text-sm font-medium text-gray-700 mb-1">
      {label}
    </label>
    <input
      type={type}
      name={name}
      id={name}
      value={value}
      onChange={onChange}
      placeholder={name === "Items" ? "e.g., T-Shirt" : "0.00"}
      className="block w-full border border-gray-300 rounded-md shadow-sm p-2.5 focus:ring-blue-500 focus:border-blue-500 transition-colors"
      required={name === "Items"}
    />
  </div>
));

export default function ItemRegistration() {
  const [type, setType] = useState("gents"); // Default lowercase
  const [items, setItems] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM_STATE);
  const [loading, setLoading] = useState(true);

  const navigate = useNavigate();

  const fetchItems = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_URL}/items/${type}`, {
        withCredentials: true,
      });
      setItems(res.data);
    } catch (err) {
      if (err.response && err.response.status === 401) {
        alert("Session expired. Please log in.");
        navigate("/");
      } else {
        console.error("Error fetching items:", err);
        // alert("Error fetching items.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, [type, navigate]);

  const openAddNewModal = () => {
    setEditingItem(null);
    setFormData(EMPTY_FORM_STATE);
    setShowModal(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    const stringData = {};
    for (const key in EMPTY_FORM_STATE) {
      stringData[key] = String(item[key] || "");
    }
    stringData.id = item.id;
    setFormData(stringData);
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingItem(null);
    setFormData(EMPTY_FORM_STATE);
  };

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.Items) {
      alert("Item Name is required.");
      return;
    }

    const dataToSend = {
      Items: formData.Items,
      WashAndDry: parseFloat(formData.WashAndDry) || 0,
      After5Days: parseFloat(formData.After5Days) || 0,
      After3Days: parseFloat(formData.After3Days) || 0,
      AfterOneDay: parseFloat(formData.AfterOneDay) || 0,
      DryExpress: parseFloat(formData.DryExpress) || 0,
      Ironing: parseFloat(formData.Ironing) || 0,
      PressingExpress: parseFloat(formData.PressingExpress) || 0,
      PressingNormal: parseFloat(formData.PressingNormal) || 0,
      InitialWeight: parseFloat(formData.InitialWeight) || 0,
      InitialWeightPrice: parseFloat(formData.InitialWeightPrice) || 0,
      ExtraWeightPrice: parseFloat(formData.ExtraWeightPrice) || 0,
      type: type, // Use current filtered type
    };

    try {
      if (editingItem) {
        await axios.put(
          `${API_URL}/items/${type}/${editingItem.id}`,
          dataToSend,
          { withCredentials: true }
        );
        alert("Item updated successfully!");
      } else {
        await axios.post(
          `${API_URL}/items/${type}`, // Use 'type' in URL if route expects it
          { ...dataToSend, type }, // Also send type in body as controller expects it
          { withCredentials: true }
        );
        alert("Item added successfully!");
      }
      closeModal();
      await fetchItems();
    } catch (err) {
      console.error("Error saving item:", err);
      alert(err.response?.data?.message || "Error saving item.");
    }
  };

  const handleDelete = async (item) => {
    if (window.confirm(`Are you sure you want to delete "${item.Items}"?`)) {
      try {
        await axios.delete(
          `${API_URL}/items/${type}/${item.id}`, // Filter type irrelevant for delete by ID usually, but route might require it
          { withCredentials: true }
        );
        alert("Item deleted successfully!");
        await fetchItems();
      } catch (err) {
        console.error("Error deleting item:", err);
        alert(err.response?.data?.message || "Error deleting item.");
      }
    }
  };

  return (
    <div className="max-w-7xl mx-auto">
      <h2 className="text-3xl font-bold text-slate-800 text-center mb-8">
        Item Price List
      </h2>

      {/* Type Toggle */}
      <div className="flex justify-center mb-8">
        <div className="bg-white p-1.5 rounded-xl shadow-sm border border-gray-200 inline-flex">
          {['gents', 'ladies', 'common'].map((t) => (
            <button
              key={t}
              onClick={() => setType(t)}
              className={`px-6 py-2.5 rounded-lg font-medium text-sm transition-all duration-200 capitalize ${type === t
                  ? "bg-slate-900 text-white shadow-md"
                  : "text-slate-600 hover:bg-gray-100"
                }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Items Table */}
      <div className="bg-white shadow-lg rounded-2xl overflow-hidden border border-gray-100">
        <div className="px-6 py-5 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
          <h3 className="text-xl font-semibold text-slate-800 capitalize">
            {type} Items
          </h3>
          <button
            onClick={openAddNewModal}
            className="bg-blue-600 text-white font-medium py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors shadow-sm flex items-center gap-2"
          >
            <Plus size={18} />
            <span>Add Item</span>
          </button>
        </div>

        {loading ? (
          <div className="p-8 text-center text-gray-500">Loading items...</div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center text-gray-500 bg-white">
            <p className="mb-2 text-lg">No items found for this category.</p>
            <p className="text-sm">Click "Add Item" to create one.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Item Name</th>
                  {type === "common" ? (
                    <>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Initial Weight</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Initial Price</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Extra / kg</th>
                    </>
                  ) : (
                    <>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Wash&Dry</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Ironing</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Dry (Exp)</th>
                    </>
                  )}
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{item.Items}</td>

                    {type === "common" ? (
                      <>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{item.InitialWeight} kg</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">Rs. {item.InitialWeightPrice}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">Rs. {item.ExtraWeightPrice}</td>
                      </>
                    ) : (
                      <>
                        <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-500">{item.WashAndDry || '-'}</td>
                        <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-500">{item.Ironing || '-'}</td>
                        <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-500">{item.DryExpress || '-'}</td>
                      </>
                    )}

                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => openEditModal(item)}
                          className="text-indigo-600 hover:text-indigo-900 p-1 hover:bg-indigo-50 rounded"
                        >
                          <Edit size={18} />
                        </button>
                        <button
                          onClick={() => handleDelete(item)}
                          className="text-red-600 hover:text-red-900 p-1 hover:bg-red-50 rounded"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 transition-opacity">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col animate-in fade-in zoom-in duration-200">
            <div className="flex justify-between items-center p-6 border-b border-gray-100">
              <h3 className="text-xl font-bold text-slate-800">
                {editingItem ? "Edit Item" : "Add New Item"} <span className="text-gray-400 text-sm font-normal ml-2">({type})</span>
              </h3>
              <button
                onClick={closeModal}
                className="text-gray-400 hover:text-gray-600 p-1 rounded-full hover:bg-gray-100 transition-colors"
              >
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="overflow-y-auto p-6">
              <div className="mb-6">
                <FormInput
                  label="Item Name"
                  name="Items"
                  type="text"
                  value={formData.Items}
                  onChange={handleFormChange}
                />
              </div>

              {type === "common" ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <FormInput
                    label="Initial Weight (kg)"
                    name="InitialWeight"
                    value={formData.InitialWeight}
                    onChange={handleFormChange}
                  />
                  <FormInput
                    label="Price for Initial Weight"
                    name="InitialWeightPrice"
                    value={formData.InitialWeightPrice}
                    onChange={handleFormChange}
                  />
                  <FormInput
                    label="Extra Price per kg"
                    name="ExtraWeightPrice"
                    value={formData.ExtraWeightPrice}
                    onChange={handleFormChange}
                  />
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="space-y-4">
                    <h4 className="font-semibold text-blue-800 text-sm uppercase tracking-wide border-b pb-1">Basic Service</h4>
                    <FormInput label="Wash & Dry" name="WashAndDry" value={formData.WashAndDry} onChange={handleFormChange} />
                    <FormInput label="Ironing" name="Ironing" value={formData.Ironing} onChange={handleFormChange} />
                  </div>

                  <div className="space-y-4">
                    <h4 className="font-semibold text-blue-800 text-sm uppercase tracking-wide border-b pb-1">Dry Cleaning</h4>
                    <FormInput label="Express" name="DryExpress" value={formData.DryExpress} onChange={handleFormChange} />
                    <FormInput label="1 Day" name="AfterOneDay" value={formData.AfterOneDay} onChange={handleFormChange} />
                    <FormInput label="3 Days" name="After3Days" value={formData.After3Days} onChange={handleFormChange} />
                    <FormInput label="5 Days" name="After5Days" value={formData.After5Days} onChange={handleFormChange} />
                  </div>

                  <div className="space-y-4">
                    <h4 className="font-semibold text-blue-800 text-sm uppercase tracking-wide border-b pb-1">Pressing</h4>
                    <FormInput label="Express" name="PressingExpress" value={formData.PressingExpress} onChange={handleFormChange} />
                    <FormInput label="Normal" name="PressingNormal" value={formData.PressingNormal} onChange={handleFormChange} />
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-3 mt-8 pt-6 border-t border-gray-100">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-5 py-2.5 rounded-lg text-gray-700 font-medium hover:bg-gray-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 shadow-sm transition-colors"
                >
                  {editingItem ? "Update Item" : "Save Item"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}