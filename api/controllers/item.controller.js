// const Item = require("../models/item.model.js");

// // --- Helper to get item type from URL ---
// // The URL will be e.g., /api/items/gents or /api/items/ladies
// const getItemType = (req) => {
//   return req.params.type; // 'gents' or 'ladies'
// };

// // --- Create new item ---
// exports.createItem = (req, res) => {
//   const type = getItemType(req);
//   const itemData = req.body;

//   Item.create(type, itemData, (err, data) => {
//     if (err) {
//       res.status(500).send({ message: err.message || "Error creating item." });
//     } else {
//       res.status(201).send(data);
//     }
//   });
// };

// // --- Get all items for a type ---
// exports.getItems = (req, res) => {
//   const type = getItemType(req);

//   Item.findAll(type, (err, data) => {
//     if (err) {
//       res
//         .status(500)
//         .send({ message: err.message || "Error retrieving items." });
//     } else {
//       res.status(200).send(data);
//     }
//   });
// };

// // --- Get a single item by ID ---
// exports.getOneItem = (req, res) => {
//   const type = getItemType(req);
//   const id = req.params.id;

//   Item.findById(type, id, (err, data) => {
//     if (err) {
//       res.status(500).send({ message: err.message });
//     } else if (data) {
//       res.status(200).send(data);
//     } else {
//       res.status(404).send({ message: `Item not found with id ${id}.` });
//     }
//   });
// };

// // --- Update an item by ID ---
// exports.updateItem = (req, res) => {
//   const type = getItemType(req);
//   const id = req.params.id;
//   const itemData = req.body;

//   Item.update(type, id, itemData, (err, data) => {
//     if (err) {
//       res.status(500).send({ message: err.message });
//     } else if (data.changes === 0) {
//       res.status(404).send({ message: `Item not found with id ${id}.` });
//     } else {
//       res.status(200).send({ message: "Item updated successfully." });
//     }
//   });
// };

// // --- Delete an item by ID ---
// exports.deleteItem = (req, res) => {
//   const type = getItemType(req);
//   const id = req.params.id;

//   Item.remove(type, id, (err, data) => {
//     if (err) {
//       res.status(500).send({ message: err.message });
//     } else if (data.changes === 0) {
//       res.status(404).send({ message: `Item not found with id ${id}.` });
//     } else {
//       res.status(200).send({ message: "Item deleted successfully." });
const Item = require("../models/item.model.js");

// Create and Save a new Item
exports.createItem = (req, res) => {
  // Validate request
  if (!req.body.Items || !req.body.type) {
    res.status(400).send({
      message: "Content can not be empty! Name and Type are required."
    });
    return;
  }

  // Map frontend "Items" to backend "name"
  // Map frontend "type" to backend "category"
  const itemData = {
    name: req.body.Items,
    category: req.body.type.toLowerCase(), // Ensure lowercase for DB consistency
    wash_dry: req.body.WashAndDry,
    dry_clean_5d: req.body.After5Days,
    dry_clean_3d: req.body.After3Days,
    dry_clean_1d: req.body.AfterOneDay,
    dry_clean_express: req.body.DryExpress,
    ironing: req.body.Ironing,
    press_express: req.body.PressingExpress,
    press_normal: req.body.PressingNormal,
    initial_weight: req.body.InitialWeight,
    initial_price: req.body.InitialWeightPrice,
    extra_weight_price: req.body.ExtraWeightPrice,
  };

  Item.create(itemData, (err, data) => {
    if (err)
      res.status(500).send({
        message: err.message || "Some error occurred while creating the Item."
      });
    else res.send(data);
  });
};

// Retrieve all Items by type
exports.getItems = (req, res) => {
  const type = req.params.type.toLowerCase();

  Item.findAllByCategory(type, (err, data) => {
    if (err)
      res.status(500).send({
        message: err.message || "Some error occurred while retrieving items."
      });
    else {
      // Helper to map DB columns back to frontend expected keys
      // This ensures the frontend doesn't break even if DB columns changed
      const mappedData = data.map(item => ({
        id: item.id,
        Items: item.name,
        type: item.category,
        WashAndDry: item.wash_dry,
        After5Days: item.dry_clean_5d,
        After3Days: item.dry_clean_3d,
        AfterOneDay: item.dry_clean_1d,
        DryExpress: item.dry_clean_express,
        Ironing: item.ironing,
        PressingExpress: item.press_express,
        PressingNormal: item.press_normal,
        InitialWeight: item.initial_weight,
        InitialWeightPrice: item.initial_price,
        ExtraWeightPrice: item.extra_weight_price
      }));
      res.send(mappedData);
    }
  });
};

// Update an Item by id
exports.updateItem = (req, res) => {
  if (!req.body) {
    return res.status(400).send({
      message: "Data to update can not be empty!"
    });
  }

  const id = req.params.id;

  const itemData = {
    name: req.body.Items,
    category: req.body.type.toLowerCase(),
    wash_dry: req.body.WashAndDry,
    dry_clean_5d: req.body.After5Days,
    dry_clean_3d: req.body.After3Days,
    dry_clean_1d: req.body.AfterOneDay,
    dry_clean_express: req.body.DryExpress,
    ironing: req.body.Ironing,
    press_express: req.body.PressingExpress,
    press_normal: req.body.PressingNormal,
    initial_weight: req.body.InitialWeight,
    initial_price: req.body.InitialWeightPrice,
    extra_weight_price: req.body.ExtraWeightPrice,
  };

  Item.update(id, itemData, (err, data) => {
    if (err) {
      if (err.kind === "not_found") {
        res.status(404).send({
          message: `Not found Item with id ${id}.`
        });
      } else {
        res.status(500).send({
          message: "Error updating Item with id " + id
        });
      }
    } else res.send(data);
  });
};

// Delete an Item by id
exports.deleteItem = (req, res) => {
  Item.remove(req.params.id, (err, data) => {
    if (err) {
      if (err.kind === "not_found") {
        res.status(404).send({
          message: `Not found Item with id ${req.params.id}.`
        });
      } else {
        res.status(500).send({
          message: "Could not delete Item with id " + req.params.id
        });
      }
    } else res.send({ message: "Item was deleted successfully!" });
  });
};
