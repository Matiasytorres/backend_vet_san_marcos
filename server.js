require('dotenv').config();

const secreto = process.env.JWT_SECRET || '';
if (secreto.length < 32) {
  console.error('JWT_SECRET debe tener al menos 32 caracteres (256 bits para HS256).');
  process.exit(1);
}

const app = require('./src/app');
const { sequelize } = require('./src/models');

const PORT = process.env.PORT || 3000;

sequelize.sync({ alter: false })
  .then(() => {
    console.log('BD conectada y sincronizada');
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Backend listo en puerto ${PORT}`);
    });
  })
  .catch(err => console.error('Error BD:', err));