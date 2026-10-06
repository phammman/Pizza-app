import Product from "../models/productModel.js";

export const createProduct = async (req, res) => {

  try {

    const product = await Product.create({

      name: req.body.name,

      category: req.body.category,

      price: req.body.price,

      description: req.body.description,

      image: req.file
        ? `http://localhost:5000/uploads/${req.file.filename}`
        : "",

      stock: req.body.stock,

      isFeatured: req.body.isFeatured,

    });

    res.status(201).json({
      success: true,
      data: product,
    });

  } catch (error) {

    console.log(error);

    res.status(500).json({
      success: false,
      message: error.message,
    });

  }

};