import { neon } from '@neondatabase/serverless';

// Use the unpooled DATABASE_URL from the environment
const sql = neon(process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL);

async function testDatabase() {
  console.log('🔄 Testing Neon PostgreSQL connection...');
  
  try {
    // 1. Create a test table
    console.log('\n1. Creating test table...');
    await sql`
      CREATE TABLE IF NOT EXISTS test_table (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        value INTEGER,
        created_at TIMESTAMP DEFAULT NOW()
      )
    `;
    console.log('✅ Table created successfully');

    // 2. Insert a row
    console.log('\n2. Inserting test row...');
    const insertResult = await sql`
      INSERT INTO test_table (name, value)
      VALUES ('test_row', 42)
      RETURNING id, name, value, created_at
    `;
    console.log('✅ Row inserted:', insertResult[0]);

    // 3. Read the row back
    console.log('\n3. Reading row back...');
    const rows = await sql`
      SELECT * FROM test_table WHERE name = 'test_row'
    `;
    console.log('✅ Row read back:', rows[0]);

    // 4. Query all products to verify real data
    console.log('\n4. Querying products table...');
    const products = await sql`
      SELECT id, title, base_price, stock FROM product_variant pv
      JOIN product p ON p.id = pv.product_id
      LIMIT 5
    `;
    console.log('✅ Products from database:');
    products.forEach(p => {
      console.log(`  - ${p.title}: ${p.base_price} تومان, Stock: ${p.stock}`);
    });

    // 5. Clean up test table
    console.log('\n5. Cleaning up test table...');
    await sql`DROP TABLE IF EXISTS test_table`;
    console.log('✅ Test table dropped');

    console.log('\n✅ All database operations successful!');
    return true;
  } catch (error) {
    console.error('❌ Error:', error.message);
    return false;
  }
}

testDatabase().then(success => {
  process.exit(success ? 0 : 1);
});
