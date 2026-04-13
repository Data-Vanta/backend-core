const { up: upConnectors, down: downConnectors } = require('./createConnectorsTable');

async function up() {
  await upConnectors();
}

async function down() {
  await downConnectors();
}

if (require.main === module) {
  const action = process.argv[2] || 'up';
  const runner = action === 'down' ? down : up;

  runner()
    .then(() => {
      console.log(`migration ${action} complete`);
      process.exit(0);
    })
    .catch((err) => {
      console.error(`migration ${action} failed`, err);
      process.exit(1);
    });
}

module.exports = {
  up,
  down,
};
