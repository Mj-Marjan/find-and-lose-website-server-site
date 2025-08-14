require('dotenv').config();
const express = require('express');
const serverless = require('serverless-http');

const admin = require("firebase-admin");
// const admin = require("firebase-admin");

admin.initializeApp({
  credential: admin.credential.cert({
    projectId: process.env.FIREBASE_PROJECT_ID,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
  }),
});


const cors = require('cors');

const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');


const app = express();
const port = process.env.PORT || 3000;


app.use(cors());
app.use(express.json());




const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.kdulezs.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  }
});



// admin.initializeApp({
//   credential: admin.credential.cert(serviceAccount)
// });



const verifyFirebaseToken = async (req, res, next) => {

  const authHeader = req.headers?.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).send({ message: 'Unauthorized access' });
  }

  const token = authHeader.split(' ')[1];


  try{
    const decoded = await admin.auth().verifyIdToken(token);
    console.log('Decoded Firebase token:', decoded);
    req.decoded = decoded;
    next();
  }
  catch (error) {
    console.error('Error verifying Firebase token:', error);
    return res.status(401).send({ message: 'Unauthorized access' });
  }


  
}

async function run() {
  try {
    // Connect the client to the server	(optional starting in v4.7)
    // await client.connect();

    const itemsCollection = client.db('lostAndFound').collection('items');

    app.get('/items', async (req, res) => {
        const result = await itemsCollection.find().toArray();
        res.send(result);
    })


    app.post('/items', async(req,res) => {
        const newItem = req.body;
        console.log(newItem);
        const result = await itemsCollection.insertOne(newItem);
        res.send(result);
    })

    // Updated code to handle item updates
    app.put('/items/:id', async (req, res) => {
      const id = req.params.id;
      const filter = { _id: new ObjectId(id) };
      const options = { upsert: true };
      const updateItems = req.body;
      const updateDoc = {
        $set: {
          ...updateItems
        }
      };
      const result = await itemsCollection.updateOne(filter, updateDoc, options);
      res.send(result);
    })

    // Delete an item by ID
    app.delete('/items/:id', async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await itemsCollection.deleteOne(query);
      res.send(result);
    });

    // Get A View Item by ID
    app.get('/items/:id', async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await itemsCollection.findOne(query);
      res.send(result);
    });

  // MY Item List Code
    app.get('/my-items', verifyFirebaseToken, async (req, res) => {
      const email = req.query.email;

      if (email !== req.decoded.email) {
        return res.status(403).send({ message: 'Forbidden access' });

      }

      if (!email) {
        return res.status(400).send({ error: 'Email query parameter is required' });
      }
      const query = { email: email };
      const result = await itemsCollection.find(query).toArray();
      res.send(result);
    });

    // recoveredItemsCollection code 

    const recoveredItemsCollection = client.db('lostAndFound').collection('recoveredItems');
    app.post('/recovered-items', async (req, res) => {
      const recoveredInfo = req.body;
      const result = await recoveredItemsCollection.insertOne(recoveredInfo);
      res.send(result);
    });


    // Get Recovered Items List Code
   app.get('/recovered-items', async (req, res) => {
  const email = req.query.email;
  if(!email){
    return res.status(400).send({ error: "Email query parameter is required" });
  }
  const result = await recoveredItemsCollection.find({ originalPostOwnerEmail: email }).toArray();
  res.send(result);
});

    // Recovered Items List Code
    app.patch('/items/recover/:id', async (req, res) => {
      const id = req.params.id;
      const filter = { _id: new ObjectId(id) };
      const updateDoc = {
        $set: {
             status: "recovered"
        }
      };
      const result = await itemsCollection.updateOne(filter, updateDoc);
      res.send(result);
    });

    // Send a ping to confirm a successful connection
    // await client.db("admin").command({ ping: 1 });
    // console.log("Pinged your deployment. You successfully connected to MongoDB!");
  } finally {
    // Ensures that the client will close when you finish/error
    // await client.close();
  }
}
run().catch(console.dir);


app.get('/', (req, res) => {
  res.send('lost & found Server is running!');
});

// app.listen(port, () => {
//   console.log(`Server is running on http://localhost:${port}`);
// });

module.exports = app;

module.exports.handler = serverless(app);
