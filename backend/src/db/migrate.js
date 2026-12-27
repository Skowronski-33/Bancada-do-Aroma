const fs = require('fs');
const path = require('path');
require('dotenv').config();
const db = require('./connection');

const schemaPath = path.join(__dirname, 'schema.sql');
const schema = fs.readFileSync(schemaPath, 'utf8');

db.exec(schema);

console.log('Schema aplicado com sucesso em', process.env.DB_PATH || './data/bemmequer.sqlite');
