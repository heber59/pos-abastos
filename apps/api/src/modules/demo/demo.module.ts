import { Controller, Get, Module } from '@nestjs/common';
import { AppModule } from '../../app.module';
import { Product } from '../catalog/product';
import { Customer } from '../customers/customer';
import { PaymentSettings } from '../payments/payment-settings';
import { capturePurchase } from '../purchases/purchase';

@Controller('demo')
class DemoController {
  @Get('resumen')
  getSummary() {
    const product = Product.create('producto-demo', {
      name: 'Naranja',
      baseUnit: 'g',
      formats: [{
        id: 'caja-demo',
        name: 'Caja de 10 kg',
        purchaseEnabled: true,
        saleEnabled: true,
        kind: 'fixed',
        factorToBase: '10000',
      }],
    });
    const purchase = capturePurchase({
      date: '2026-11-27',
      lines: [{ product, formatId: 'caja-demo', quantity: '2', lineCost: '80000' }],
      paidAmount: '30000',
      dueDate: '2026-12-04',
    });
    const [{ movement }] = purchase.lines;
    const customer = Customer.create('cliente-demo', {
      name: 'Cliente de muestra',
      documentNumber: 'DOCUMENTO-DEMO',
    });
    const settings = PaymentSettings.create({
      offerSalesReceipt: false,
      methods: [{
        id: 'efectivo-demo',
        name: 'Efectivo',
        requiresReference: false,
        requiresSupport: false,
      }],
      destinations: [{
        id: 'caja-principal-demo',
        methodId: 'efectivo-demo',
        name: 'Caja de muestra',
        active: true,
      }],
    });
    const { method } = settings.selectForNewPayment('efectivo-demo', 'caja-principal-demo');

    return {
      producto: {
        nombre: product.configuration.name,
        unidad: movement.baseUnit,
        formato: movement.formatName,
        cantidadBase: movement.normalizedQuantity,
      },
      compra: {
        total: purchase.total,
        saldo: purchase.payment.balance,
        estado: purchase.payment.status,
      },
      cliente: { nombre: customer.profile.name },
      pago: { nombre: method.name },
    };
  }
}

@Module({ imports: [AppModule], controllers: [DemoController] })
export class DemoModule {}
