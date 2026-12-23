// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

// Requires OpenZeppelin Contracts v4.x (pinned to 4.9.6 in package.json).
// v5 removed Counters and _exists and changed the Ownable constructor.
import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Counters.sol";
import "@openzeppelin/contracts/utils/Base64.sol";
import "@openzeppelin/contracts/utils/Strings.sol";

contract FlexPass is ERC721, ERC721URIStorage, Ownable {
    using Counters for Counters.Counter;
    
    Counters.Counter private _tokenIdCounter;
    
    // USDC token contract (Base Sepolia)
    IERC20 public immutable usdcToken;
    
    struct Pass {
        uint256 providerId;
        uint256 expiryTimestamp;
        uint256 purchaseTimestamp;
        address buyer;
        uint256 durationSeconds;
        uint256 pricePaid;
    }
    
    struct Provider {
        string name;
        string logoUrl;
        uint256 hourlyRateUsdc; // Rate in USDC (6 decimals)
        bool active;
    }
    
    mapping(uint256 => Pass) public passes;
    mapping(uint256 => Provider) public providers;
    mapping(address => mapping(uint256 => uint256)) public activePassByProvider; // user => providerId => tokenId (0 = none)
    
    uint256 public nextProviderId = 1;
    uint256 public totalCollectedUsdc;

    // Off-chain payments (Razorpay): the minter issues passes after verifying payment
    address public minter;
    mapping(bytes32 => uint256) public passByPaymentRef; // paymentRef => tokenId (0 = unused)

    event PassPurchased(
        uint256 indexed tokenId,
        address indexed buyer,
        uint256 indexed providerId,
        uint256 durationSeconds,
        uint256 pricePaid,
        uint256 expiryTimestamp
    );
    
    event PassRevoked(uint256 indexed tokenId, address indexed owner);
    event PassExtended(uint256 indexed tokenId, uint256 newExpiryTimestamp, uint256 additionalCost);
    event ProviderAdded(uint256 indexed providerId, string name, uint256 hourlyRate);
    event ProviderUpdated(uint256 indexed providerId, string name, uint256 hourlyRate);
    event MinterUpdated(address indexed minter);
    event PassIssued(uint256 indexed tokenId, address indexed to, bytes32 paymentRef);

    constructor(address _usdcToken) ERC721("FlexPass", "FLEX") {
        usdcToken = IERC20(_usdcToken);
        
        // Add default providers
        _addProvider("ChatGPT", "https://cdn.openai.com/API/logo-chatgpt.svg", 5000000); // $5/hour
        _addProvider("Spotify", "https://storage.googleapis.com/pr-newsroom-wp/1/2018/11/Spotify_Logo_CMYK_Black.png", 2000000); // $2/hour
        _addProvider("Netflix", "https://assets.nflxext.com/ffe/siteui/common/icons/nficon2016.png", 3000000); // $3/hour
        _addProvider("Kindle", "https://m.media-amazon.com/images/I/11tViNK8IlL.png", 1500000); // $1.5/hour
    }
    
    function buyPass(uint256 providerId, uint256 durationSeconds) external returns (uint256) {
        _validatePurchase(msg.sender, providerId, durationSeconds);

        // Calculate price
        uint256 price = calculatePrice(providerId, durationSeconds);
        require(price > 0, "Invalid price");

        // Transfer USDC from buyer
        require(usdcToken.transferFrom(msg.sender, address(this), price), "USDC transfer failed");
        totalCollectedUsdc += price;

        return _mintPass(msg.sender, providerId, durationSeconds, price);
    }

    // Mints a pass paid for off-chain. paymentRef identifies the payment (e.g. a hashed
    // Razorpay order ID) and can only be used once, so retries never mint twice
    function issuePass(address to, uint256 providerId, uint256 durationSeconds, bytes32 paymentRef) external returns (uint256) {
        require(msg.sender == minter || msg.sender == owner(), "Not minter");
        require(passByPaymentRef[paymentRef] == 0, "Payment already used");
        _validatePurchase(to, providerId, durationSeconds);

        // Recorded at the USDC list price for reference; no USDC enters the contract
        uint256 tokenId = _mintPass(to, providerId, durationSeconds, calculatePrice(providerId, durationSeconds));
        passByPaymentRef[paymentRef] = tokenId;

        emit PassIssued(tokenId, to, paymentRef);
        return tokenId;
    }

    function setMinter(address _minter) external onlyOwner {
        minter = _minter;
        emit MinterUpdated(_minter);
    }

    function _validatePurchase(address buyer, uint256 providerId, uint256 durationSeconds) internal view {
        require(providers[providerId].active, "Provider not active");
        require(durationSeconds > 0, "Duration must be positive");
        require(durationSeconds <= 30 days, "Duration too long");

        // Check if user already has an active pass for this provider
        require(!hasActivePass(buyer, providerId), "Already have active pass for this provider");
    }

    function _mintPass(address to, uint256 providerId, uint256 durationSeconds, uint256 price) internal returns (uint256) {
        // IDs start at 1 because 0 means "no pass" in activePassByProvider
        _tokenIdCounter.increment();
        uint256 tokenId = _tokenIdCounter.current();

        uint256 expiryTimestamp = block.timestamp + durationSeconds;

        passes[tokenId] = Pass({
            providerId: providerId,
            expiryTimestamp: expiryTimestamp,
            purchaseTimestamp: block.timestamp,
            buyer: to,
            durationSeconds: durationSeconds,
            pricePaid: price
        });

        activePassByProvider[to][providerId] = tokenId;

        _safeMint(to, tokenId);
        _setTokenURI(tokenId, _generateTokenURI(tokenId));

        emit PassPurchased(tokenId, to, providerId, durationSeconds, price, expiryTimestamp);

        return tokenId;
    }
    
    function extendPass(uint256 tokenId, uint256 additionalSeconds) external {
        require(ownerOf(tokenId) == msg.sender, "Not pass owner");
        require(additionalSeconds > 0, "Additional duration must be positive");
        require(additionalSeconds <= 30 days, "Extension too long");
        
        Pass storage pass = passes[tokenId];
        require(pass.providerId != 0, "Pass not found");

        // Reviving an expired pass makes it the owner's active pass for this provider
        if (activePassByProvider[msg.sender][pass.providerId] != tokenId) {
            require(!hasActivePass(msg.sender, pass.providerId), "Already have active pass for this provider");
            activePassByProvider[msg.sender][pass.providerId] = tokenId;
        }

        // Calculate additional cost
        uint256 additionalCost = calculatePrice(pass.providerId, additionalSeconds);
        require(additionalCost > 0, "Invalid price");
        
        // Transfer additional USDC
        require(usdcToken.transferFrom(msg.sender, address(this), additionalCost), "USDC transfer failed");
        
        // Extend from now if the pass has already expired, so paid time isn't lost
        uint256 extendFrom = pass.expiryTimestamp > block.timestamp ? pass.expiryTimestamp : block.timestamp;
        pass.expiryTimestamp = extendFrom + additionalSeconds;
        pass.durationSeconds += additionalSeconds;
        pass.pricePaid += additionalCost;
        totalCollectedUsdc += additionalCost;
        
        _setTokenURI(tokenId, _generateTokenURI(tokenId));
        
        emit PassExtended(tokenId, pass.expiryTimestamp, additionalCost);
    }
    
    function revokePass(uint256 tokenId) external {
        require(ownerOf(tokenId) == msg.sender, "Not pass owner");
        
        Pass storage pass = passes[tokenId];
        require(pass.providerId != 0, "Pass not found");
        
        // Clear active pass mapping, unless it points at a different pass
        if (activePassByProvider[msg.sender][pass.providerId] == tokenId) {
            activePassByProvider[msg.sender][pass.providerId] = 0;
        }
        
        // Burn the token
        _burn(tokenId);
        
        emit PassRevoked(tokenId, msg.sender);
    }
    
    function isValid(uint256 tokenId) public view returns (bool) {
        if (!_exists(tokenId)) return false;
        return passes[tokenId].expiryTimestamp > block.timestamp;
    }

    function hasActivePass(address user, uint256 providerId) public view returns (bool) {
        uint256 tokenId = activePassByProvider[user][providerId];
        return tokenId != 0 && isValid(tokenId) && ownerOf(tokenId) == user;
    }
    
    function calculatePrice(uint256 providerId, uint256 durationSeconds) public view returns (uint256) {
        require(providers[providerId].active, "Provider not active");
        
        uint256 hourlyRate = providers[providerId].hourlyRateUsdc;
        uint256 durationHours = (durationSeconds + 3599) / 3600; // Round up to nearest hour
        
        return hourlyRate * durationHours;
    }
    
    function addProvider(string memory name, string memory logoUrl, uint256 hourlyRateUsdc) external onlyOwner returns (uint256) {
        return _addProvider(name, logoUrl, hourlyRateUsdc);
    }
    
    function _addProvider(string memory name, string memory logoUrl, uint256 hourlyRateUsdc) internal returns (uint256) {
        uint256 providerId = nextProviderId++;
        
        providers[providerId] = Provider({
            name: name,
            logoUrl: logoUrl,
            hourlyRateUsdc: hourlyRateUsdc,
            active: true
        });
        
        emit ProviderAdded(providerId, name, hourlyRateUsdc);
        return providerId;
    }
    
    function updateProvider(uint256 providerId, string memory name, string memory logoUrl, uint256 hourlyRateUsdc, bool active) external onlyOwner {
        require(providerId != 0 && providerId < nextProviderId, "Provider not found");
        
        providers[providerId] = Provider({
            name: name,
            logoUrl: logoUrl,
            hourlyRateUsdc: hourlyRateUsdc,
            active: active
        });
        
        emit ProviderUpdated(providerId, name, hourlyRateUsdc);
    }
    
    function withdrawUsdc(uint256 amount) external onlyOwner {
        require(amount <= totalCollectedUsdc, "Insufficient balance");
        require(usdcToken.transfer(owner(), amount), "USDC transfer failed");
        totalCollectedUsdc -= amount;
    }
    
    function getPassesByOwner(address owner) external view returns (uint256[] memory) {
        uint256 balance = balanceOf(owner);
        uint256[] memory tokenIds = new uint256[](balance);
        
        uint256 currentIndex = 0;
        for (uint256 i = 1; i <= _tokenIdCounter.current(); i++) {
            if (_exists(i) && ownerOf(i) == owner) {
                tokenIds[currentIndex] = i;
                currentIndex++;
            }
        }
        
        return tokenIds;
    }
    
    function _generateTokenURI(uint256 tokenId) internal view returns (string memory) {
        Pass memory pass = passes[tokenId];
        Provider memory provider = providers[pass.providerId];

        // Built in parts to stay under the EVM stack limit
        bytes memory attributes = abi.encodePacked(
            '"attributes":[',
            '{"trait_type":"Provider","value":"', provider.name, '"},',
            '{"trait_type":"Expiry","value":"', Strings.toString(pass.expiryTimestamp), '"},',
            '{"trait_type":"Duration","value":"', Strings.toString(pass.durationSeconds), '"}',
            ']'
        );
        bytes memory json = abi.encodePacked(
            '{"name":"FlexPass #', Strings.toString(tokenId), '",',
            '"description":"Subscription pass for ', provider.name, '",',
            '"image":"', provider.logoUrl, '",',
            attributes,
            '}'
        );

        return _toDataUri(json);
    }

    function _toDataUri(bytes memory json) internal pure returns (string memory) {
        return string(abi.encodePacked("data:application/json;base64,", Base64.encode(json)));
    }

    // Keep activePassByProvider in sync when passes change hands, so the
    // one-active-pass-per-provider rule holds for both sender and recipient
    function _afterTokenTransfer(address from, address to, uint256 firstTokenId, uint256 batchSize) internal override {
        super._afterTokenTransfer(from, to, firstTokenId, batchSize);

        // Mints and burns are handled in buyPass and revokePass
        if (from == address(0) || to == address(0)) return;

        uint256 providerId = passes[firstTokenId].providerId;

        if (activePassByProvider[from][providerId] == firstTokenId) {
            activePassByProvider[from][providerId] = 0;
        }

        if (isValid(firstTokenId)) {
            require(!hasActivePass(to, providerId), "Recipient already has active pass for this provider");
            activePassByProvider[to][providerId] = firstTokenId;
        }
    }

    // Override required functions
    function _burn(uint256 tokenId) internal override(ERC721, ERC721URIStorage) {
        super._burn(tokenId);
    }
    
    function tokenURI(uint256 tokenId) public view override(ERC721, ERC721URIStorage) returns (string memory) {
        return super.tokenURI(tokenId);
    }
    
    function supportsInterface(bytes4 interfaceId) public view override(ERC721, ERC721URIStorage) returns (bool) {
        return super.supportsInterface(interfaceId);
    }
}
