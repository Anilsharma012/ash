// Simple script to check and fix banner data structure
const fetch = require('node-fetch');

async function checkAndFixBanners() {
  try {
    // First, let's get all banners to see the current structure
    console.log('🔍 Checking current banner structure...');
    const response = await fetch('http://localhost:5173/api/banners');
    const data = await response.json();
    
    if (data.success && data.data && data.data.length > 0) {
      console.log('📊 Found existing banners with structure:');
      console.log(JSON.stringify(data.data[0], null, 2));
      
      // These banners seem to have a different structure
      // Let's clear them and reinitialize with the correct structure
      console.log('\n🧹 Old banner structure detected. Need to clear and reinitialize...');
      return false;
    } else {
      console.log('📭 No banners found or empty data');
      return true;
    }
  } catch (error) {
    console.error('❌ Error checking banners:', error.message);
    return false;
  }
}

checkAndFixBanners().then(canInitialize => {
  if (!canInitialize) {
    console.log('\n⚠️ Please manually clear the banners collection in the database');
    console.log('   and then call the initialization endpoint again.');
  } else {
    console.log('\n✅ Ready to initialize banners');
  }
});
