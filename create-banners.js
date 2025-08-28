const { MongoClient } = require('mongodb');

const MONGODB_URI = "mongodb+srv://aashishproperty:MilpkVhWrItEGSGI@cluster0.1hkn5.mongodb.net/aashish_property?retryWrites=true&w=majority";

async function createBanners() {
  let client;
  
  try {
    client = new MongoClient(MONGODB_URI);
    await client.connect();
    console.log('✅ Connected to MongoDB');
    
    const db = client.db('aashish_property');
    const bannersCollection = db.collection('banners');
    
    // Check if banners already exist
    const existingCount = await bannersCollection.countDocuments();
    console.log(`📊 Found ${existingCount} existing banners`);
    
    if (existingCount === 0) {
      const defaultBanners = [
        {
          title: "Welcome to Aashish Property",
          imageUrl: "https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=1200&h=500&fit=crop&q=80",
          link: "/properties",
          isActive: true,
          sortOrder: 1,
          createdAt: new Date(),
        },
        {
          title: "Find Your Dream Home",
          imageUrl: "https://images.unsplash.com/photo-1570129477492-45c003edd2be?w=1200&h=500&fit=crop&q=80",
          link: "/buy",
          isActive: true,
          sortOrder: 2,
          createdAt: new Date(),
        },
        {
          title: "Premium Properties in Rohtak",
          imageUrl: "https://images.unsplash.com/photo-1564013799919-ab600027ffc6?w=1200&h=500&fit=crop&q=80",
          link: "/categories",
          isActive: true,
          sortOrder: 3,
          createdAt: new Date(),
        },
      ];
      
      const result = await bannersCollection.insertMany(defaultBanners);
      console.log(`✅ Created ${result.insertedCount} default banners`);
      
      // Verify banners were created
      const banners = await bannersCollection.find({ isActive: true }).toArray();
      console.log('📋 Created banners:');
      banners.forEach((banner, index) => {
        console.log(`  ${index + 1}. ${banner.title} (Sort Order: ${banner.sortOrder})`);
      });
    } else {
      console.log('ℹ️ Banners already exist, skipping creation');
      
      // Show existing banners
      const banners = await bannersCollection.find({ isActive: true }).toArray();
      console.log('📋 Existing active banners:');
      banners.forEach((banner, index) => {
        console.log(`  ${index + 1}. ${banner.title} (Sort Order: ${banner.sortOrder})`);
      });
    }
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    if (client) {
      await client.close();
      console.log('🔌 Disconnected from MongoDB');
    }
  }
}

createBanners();
