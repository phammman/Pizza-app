const mongoose = require("mongoose");


const staffSchema = new mongoose.Schema({
    name:{
        type:String,
        required:true,
        trim:true,
    },
    email:{ 
        type:String,
        required:true,
        unique:true,
        trim:true,
    }
})


module.exports = mongoose.model("Staff", staffSchema);
