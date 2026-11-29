import { config as loadEnv } from 'dotenv';
import { DataSource } from 'typeorm';
import { buildTypeOrmOptions } from './typeorm.config';

loadEnv();

export const AppDataSource = new DataSource(buildTypeOrmOptions(process.env));
