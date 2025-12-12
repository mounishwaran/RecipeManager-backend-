const mongoose = require('mongoose')

const RecipeSchema = mongoose.Schema({
    foodname:{type: String, required: true},
    description : {type:String, required:true},
    user:{ type: mongoose.Schema.Types.ObjectId, ref: 'User'}
})

const Recipe = mongoose.model('Recipe',RecipeSchema)
module.exports = Recipe 