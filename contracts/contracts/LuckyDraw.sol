// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title LuckyDraw — Fair on-chain raffle with USDC tickets
contract LuckyDraw {
    struct Raffle {
        uint256 id;
        address creator;
        string prize;
        uint256 ticketPrice;
        uint256 maxTickets;
        address[] tickets; // each entry = one ticket holder
        bool drawn;
        address winner;
        uint256 endsAt;
        uint256 createdAt;
        uint256 prizePool; // USDC locked as prize by creator
    }

    Raffle[] public raffles;
    bool private locked;
    modifier noReentrant() { require(!locked); locked = true; _; locked = false; }

    event RaffleCreated(uint256 indexed id, address indexed creator, string prize, uint256 ticketPrice, uint256 maxTickets);
    event TicketBought(uint256 indexed id, address indexed buyer);
    event WinnerDrawn(uint256 indexed id, address indexed winner, uint256 payout);

    function create(string calldata prize, uint256 ticketPrice, uint256 maxTickets, uint256 durationSeconds) external payable returns (uint256) {
        require(bytes(prize).length > 0, "Prize required");
        require(maxTickets >= 2 && maxTickets <= 100, "2-100 tickets");
        require(durationSeconds >= 300, "Min 5 min");
        uint256 id = raffles.length;
        raffles.push();
        Raffle storage r = raffles[id];
        r.id = id; r.creator = msg.sender; r.prize = prize;
        r.ticketPrice = ticketPrice; r.maxTickets = maxTickets;
        r.drawn = false; r.endsAt = block.timestamp + durationSeconds;
        r.createdAt = block.timestamp; r.prizePool = msg.value;
        emit RaffleCreated(id, msg.sender, prize, ticketPrice, maxTickets);
        return id;
    }

    function buyTicket(uint256 id) external payable noReentrant {
        require(id < raffles.length, "Not found");
        Raffle storage r = raffles[id];
        require(!r.drawn, "Already drawn");
        require(block.timestamp < r.endsAt, "Ended");
        require(r.tickets.length < r.maxTickets, "Sold out");
        require(msg.value >= r.ticketPrice, "Wrong price");
        r.tickets.push(msg.sender);
        r.prizePool += msg.value;
        emit TicketBought(id, msg.sender);
        if (r.tickets.length == r.maxTickets) _draw(id);
    }

    function draw(uint256 id) external noReentrant {
        require(id < raffles.length, "Not found");
        Raffle storage r = raffles[id];
        require(!r.drawn, "Already drawn");
        require(block.timestamp >= r.endsAt || r.tickets.length == r.maxTickets, "Not ready");
        require(r.tickets.length > 0, "No tickets sold");
        _draw(id);
    }

    function _draw(uint256 id) internal {
        Raffle storage r = raffles[id];
        uint256 rand = uint256(keccak256(abi.encodePacked(block.timestamp, block.prevrandao, r.tickets.length, id)));
        uint256 winIdx = rand % r.tickets.length;
        r.winner = r.tickets[winIdx];
        r.drawn = true;
        uint256 payout = r.prizePool;
        r.prizePool = 0;
        (bool ok,) = payable(r.winner).call{value: payout}("");
        require(ok, "Payout failed");
        emit WinnerDrawn(id, r.winner, payout);
    }

    function getTickets(uint256 id) external view returns (address[] memory) {
        require(id < raffles.length, "Not found");
        return raffles[id].tickets;
    }

    function getAll(uint256 count) external view returns (
        uint256[] memory ids, string[] memory prizes, uint256[] memory prices,
        uint256[] memory sold, uint256[] memory max, bool[] memory drawn,
        address[] memory winners, uint256[] memory endsAt
    ) {
        uint256 len = raffles.length;
        uint256 n = count > len ? len : count;
        ids = new uint256[](n); prizes = new string[](n); prices = new uint256[](n);
        sold = new uint256[](n); max = new uint256[](n); drawn = new bool[](n);
        winners = new address[](n); endsAt = new uint256[](n);
        for (uint256 i = 0; i < n; i++) {
            Raffle storage r = raffles[len - 1 - i];
            ids[i] = r.id; prizes[i] = r.prize; prices[i] = r.ticketPrice;
            sold[i] = r.tickets.length; max[i] = r.maxTickets; drawn[i] = r.drawn;
            winners[i] = r.winner; endsAt[i] = r.endsAt;
        }
    }

    function total() external view returns (uint256) { return raffles.length; }
    receive() external payable {}
}
