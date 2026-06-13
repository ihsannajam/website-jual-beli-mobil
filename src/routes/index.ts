import { Router } from 'express';
import { RoleName } from '@prisma/client';
import authRoutes from './auth.routes';
import carRoutes from './car.routes';
import userRoutes from './user.routes';
import wishlistRoutes from './wishlist.routes';
import testDriveRoutes from './testDrive.routes';
import loanRoutes from './loan.routes';
import sellCarRoutes from './sellCar.routes';
import tradeInRoutes from './tradeIn.routes';
import inspectionRoutes from './inspection.routes';
import leadRoutes from './lead.routes';
import transactionRoutes from './transaction.routes';
import dealerRoutes from './dealer.routes';
import statsRoutes from './stats.routes';
import notificationRoutes from './notification.routes';
import { crudRouter } from '@/utils/crudFactory';
import {
  bannerCreateSchema,
  bannerUpdateSchema,
  blogCreateSchema,
  blogUpdateSchema,
  faqCreateSchema,
  faqUpdateSchema,
} from '@/validations/cms.validation';

const router = Router();

router.get('/health', (_req, res) => res.json({ success: true, message: 'API up', time: new Date().toISOString() }));

router.use('/auth', authRoutes);
router.use('/cars', carRoutes);
router.use('/users', userRoutes);
router.use('/wishlists', wishlistRoutes);
router.use('/test-drives', testDriveRoutes);
router.use('/loans', loanRoutes);
router.use('/sell-requests', sellCarRoutes);
router.use('/trade-ins', tradeInRoutes);
router.use('/inspections', inspectionRoutes);
router.use('/leads', leadRoutes);
router.use('/transactions', transactionRoutes);
router.use('/dealers', dealerRoutes);
router.use('/stats', statsRoutes);
router.use('/notifications', notificationRoutes);

// CMS resources via the generic CRUD factory (public read, admin write)
router.use('/banners', crudRouter({ model: 'banner', createSchema: bannerCreateSchema, updateSchema: bannerUpdateSchema, publicRead: true, orderBy: { position: 'asc' } }));
router.use('/faqs', crudRouter({ model: 'faq', createSchema: faqCreateSchema, updateSchema: faqUpdateSchema, publicRead: true, orderBy: { position: 'asc' } }));
router.use('/blogs', crudRouter({ model: 'blog', createSchema: blogCreateSchema, updateSchema: blogUpdateSchema, publicRead: true, writeRoles: [RoleName.ADMIN, RoleName.SUPER_ADMIN] }));

export default router;
