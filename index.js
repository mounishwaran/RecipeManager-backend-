const mongoose = require('mongoose')
const express = require('express')
const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')

const app = express()
const cors = require('cors')
require('dotenv').config()

const port = process.env.PORT || 3001

app.use(cors())
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

mongoose.connect(process.env.MONGODB_URI).then(() =>
  console.log("connected to MongoDB")
).catch(err => {
  console.log("Error connecting to mongodb");
  process.exit(1)
})

const UserSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true }
})

const User = mongoose.model('User', UserSchema)

const RecipeModel = require('./Recipe')

const JWT_SECRET = 'R7x$9KpQmA2Z!Ew8D#JtL@5sH^NfB4'

const verifyToken = (req, res, next) => {
  const authHeader = req.header('authorization'); 
  console.log('AUTH HEADER:', authHeader);

  if (!authHeader) {
    return res.status(403).send('A token is required for authentication');
  }

  const parts = authHeader.split(' '); 

  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return res.status(401).send('Invalid authorization header format');
  }

  const token = parts[1]; 
  console.log('TOKEN TO VERIFY:', token);

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) {
      console.error('JWT VERIFY ERROR:', err.message);
      return res.status(401).send('invalid token');
    }
    req.userId = decoded.userId;
    next();
  });
};

app.post('/api/register', async (req, res) => {
  try {
    const { username, email, password } = req.body;
    if (!username || !email || !password) {
      return res.status(400).send('username, email and password are required');
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = new User({ username, email, password: hashedPassword });
    await user.save();

    const token = jwt.sign({ userId: user._id }, JWT_SECRET);
    return res.status(200).json({ token });
  } catch (err) {
    console.error('REGISTER ERROR:', err);
    if (err.code === 11000) {
      const dupField = Object.keys(err.keyValue || {})[0] || 'field';
      return res.status(400).send(`${dupField} already exists`);
    }
    return res.status(500).send('Error registering user');
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body
    if (!username || !password) {
      return res.status(400).send('username and password are required')
    }

    const user = await User.findOne({ username })

    if (!user) {
      return res.status(400).send('Invalid credentials')
    }
    const ispasswordvalid = await bcrypt.compare(password, user.password)
    if (!ispasswordvalid) {
      return res.status(400).send("Invalid credentials")
    }
    const token = jwt.sign({ userId: user._id }, JWT_SECRET);
    return res.status(200).json({ token });
  } catch (err) {
    console.error('LOGIN ERROR:', err);
    return res.status(500).send('Error logging in')
  }
})

app.post('/api/food', verifyToken, async (req, res) => {
  try {
    console.log('REQ.BODY:', req.body);
    console.log('REQ.USERID:', req.userId);

    const { foodname, description } = req.body;
    if (!foodname || !description) {
      return res.status(400).send('name and description are required');
    }

    const food = new RecipeModel({ foodname, description, user: req.userId })
    await food.save()
    return res.status(201).send('Food item added')
  } catch (err) {
    console.error('ERROR SAVING RECIPE:', err);
    if (!res.headersSent) {
      return res.status(500).send({ message: 'Error adding food item', error: err.message });
    }
    console.warn('Headers already sent, cannot send error response');
  }
})

app.get('/api/foods/mine', verifyToken, async (req, res) => {
  try {
    const foodItems = await RecipeModel.find({ user: req.userId })
    return res.status(200).send(foodItems)
  } catch (err) {
    console.error('ERROR FETCHING RECIPES:', err);
    return res.status(500).send("Error fetching food items")
  }
})

app.get('/api/foods', async (req, res) => {
  try {
    const foodItems = await RecipeModel.find({}).populate('user', 'username email')
    return res.status(200).send(foodItems)
  } catch (err) {
    console.error('ERROR FETCHING RECIPES:', err);
    return res.status(500).send("Error fetching food items")
  }
})

app.put('/update', verifyToken, async (req, res) => {
  const newfoodname = req.body.newfoodname
  const id = req.body.id
  if (!id || !newfoodname) {
    return res.status(400).send('id and newfoodname are required')
  }
  try {
    const updated = await RecipeModel.findOneAndUpdate(
      { _id: id, user: req.userId },
      { name: newfoodname },
      { new: true }
    )
    if (!updated) {
      return res.status(404).send('Recipe not found or you do not have permission to update it')
    }
    return res.status(201).send("food item updated successfully")
  } catch (err) {
    console.error('ERROR UPDATING RECIPE:', err);
    return res.status(500).send("Error updating the food item")
  }
})

app.delete('/delete/:id', verifyToken, async (req, res) => {
  const id = req.params.id
  console.log(id)
  try {
    const deleted = await RecipeModel.findOneAndDelete({ _id: id, user: req.userId })
    if (!deleted) {
      return res.status(404).send('Recipe not found or you do not have permission to delete it')
    }
    return res.status(200).send("Food items deleted successfully")
  } catch (err) {
    console.error('ERROR DELETING RECIPE:', err);
    return res.status(500).send(err)
  }
})

app.listen(port, () => {
  console.log(`Server running on the port ${port}`);
})
