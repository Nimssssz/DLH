run:
	npm run dev

compose:
	docker compose up -d

build:
	docker compose up --build -d
	npm i 

deploy:
	rm -rf ./ignition/deployments artifacts cache
	npx hardhat compile
	npx hardhat ignition deploy ignition/modules/deploy.js --network ganache
	node update_files.js