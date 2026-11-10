import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { AppModule } from '../app.module';
import { User } from '../user/user.entity';
import { Vehicle } from '../vehicle/vehicle.entity';
import { Accessory } from '../accessory/accessory.entity';

async function seed() {
  const app = await NestFactory.createApplicationContext(AppModule);
  const dataSource = app.get(DataSource);

  const userRepo = dataSource.getRepository(User);
  const vehicleRepo = dataSource.getRepository(Vehicle);
  const accessoryRepo = dataSource.getRepository(Accessory);

  try {
    // Create users
    const adminPasswordHash = await bcrypt.hash('Admin@123', 10);
    const userPasswordHash = await bcrypt.hash('User@123', 10);

    await userRepo.delete({});
    await userRepo.save([
      {
        id: uuidv4(),
        name: 'Super Admin',
        email: 'admin@accessory.local',
        passwordHash: adminPasswordHash,
        role: 'super_admin',
        active: true,
        canViewEnquiries: true,
        canViewReports: true,
        canViewUsers: true,
        canManageAccessoryPrices: true,
        canManageStock: true,
      },
      {
        id: uuidv4(),
        name: 'Sales User',
        email: 'sales@accessory.local',
        passwordHash: userPasswordHash,
        role: 'user',
        active: true,
        canViewEnquiries: true,
        canViewReports: false,
        canViewUsers: false,
        canManageAccessoryPrices: false,
        canManageStock: false,
      },
    ]);

    // Create vehicles
    await vehicleRepo.delete({});
    await vehicleRepo.save([
      { id: uuidv4(), model: 'XUV 3XO', variant: 'AX5 Petrol AT', year: 2026, active: true },
      { id: uuidv4(), model: 'XUV 3XO', variant: 'MX2 Petrol MT', year: 2026, active: true },
      { id: uuidv4(), model: 'Scorpio N', variant: 'Z8 Diesel AT', year: 2026, active: true },
      { id: uuidv4(), model: 'XUV 700', variant: 'AX7 Petrol AT', year: 2025, active: true },
    ]);

    // Create accessories
    const vehicles = await vehicleRepo.find();
    await accessoryRepo.delete({});
    await accessoryRepo.save([
      {
        id: uuidv4(),
        name: 'Floor Mat Set',
        code: 'MAT-001',
        category: 'Interior',
        price: 4500,
        installCost: 0,
        gstPercent: 18,
        compatibleVehicles: vehicles,
        active: true,
      },
      {
        id: uuidv4(),
        name: 'Seat Cover (Full)',
        code: 'SC-001',
        category: 'Interior',
        price: 12000,
        installCost: 500,
        gstPercent: 18,
        compatibleVehicles: vehicles,
        active: true,
      },
      {
        id: uuidv4(),
        name: 'Door Visor',
        code: 'DV-001',
        category: 'Exterior',
        price: 2500,
        installCost: 250,
        gstPercent: 18,
        compatibleVehicles: vehicles,
        active: true,
      },
      {
        id: uuidv4(),
        name: 'Dash Camera',
        code: 'DC-001',
        category: 'Electronics',
        price: 8500,
        installCost: 250,
        gstPercent: 18,
        compatibleVehicles: vehicles.slice(0, 2),
        active: true,
      },
      {
        id: uuidv4(),
        name: 'Body Cover',
        code: 'BC-001',
        category: 'Exterior',
        price: 3200,
        installCost: 0,
        gstPercent: 18,
        compatibleVehicles: vehicles,
        active: true,
      },
    ]);

    console.log('✓ Database seeded successfully');
  } catch (error) {
    console.error('Seeding failed:', error);
  } finally {
    await app.close();
  }
}

seed();
