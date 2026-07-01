import mssql from 'mssql';

// This line tells Node.js to read your .env file into process.env
import 'dotenv/config'; 

const config = {
    user: process.env.DB_USER,       
    password: process.env.DB_PASSWORD,       
    server: process.env.DB_SERVER,             
    database: process.env.DB_NAME, 
    options: {
        encrypt: true,               
        trustServerCertificate: true // Crucial for local dev connections
    }
};

export const poolPromise = new mssql.ConnectionPool(config)
    .connect()
    .then(pool => {
        console.log(`Connected to SQL Server Database: ${process.env.DB_NAME}`);
        return pool;
    })
    .catch(err => console.log('Database Connection Failed! Bad Config: ', err));