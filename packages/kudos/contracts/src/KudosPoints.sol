// SPDX-License-Identifier: AGPL-3.0-or-later
pragma solidity 0.8.28;

/// @title Kudos
/// @notice skadoosh game points, kept in the player's own wallet. One token is one Kudo.
/// @dev The games run as a static site with no server, so nobody can vouch for a score: whatever
///      the site can ask the chain to do, anyone can ask it to do. This contract therefore treats
///      Kudos as a player's own record, not as money:
///      - Players mint their own Kudos with `claim`, limited per address per UTC day, so no one
///        can flood their balance faster than a keen player earns.
///      - Kudos can't be transferred, approved or sold, so a cheater only inflates their own
///        number and has nothing to pass on. `spend` burns a player's own Kudos.
///      - The owner can change the daily limit and nothing else: it can't mint to anyone, move
///        or burn anyone's Kudos, or stop players spending.
///      It answers the ERC-20 read calls (name, symbol, decimals, balanceOf, totalSupply) and
///      emits Transfer on mint and burn, so wallets and explorers show the balance.
contract KudosPoints {
    string public constant name = "Kudos";
    string public constant symbol = "KUDOS";
    /// @notice Whole points only, like the games.
    uint8 public constant decimals = 0;

    uint256 public totalSupply;
    mapping(address => uint256) public balanceOf;

    /// @notice Most Kudos one address may claim in one UTC day.
    uint256 public dailyLimit;
    address public owner;
    address public pendingOwner;

    struct Day {
        uint64 day;
        uint192 claimed;
    }

    mapping(address => Day) private _days;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Claimed(address indexed player, uint256 amount);
    event Spent(address indexed player, uint256 amount);
    event DailyLimitChanged(uint256 limit);
    event OwnershipTransferStarted(address indexed from, address indexed to);
    event OwnershipTransferred(address indexed from, address indexed to);

    error ZeroAmount();
    error OverDailyLimit(uint256 requested, uint256 available);
    error NotEnoughKudos(uint256 requested, uint256 balance);
    error NotTransferable();
    error NotOwner();
    error NotPendingOwner();
    error LimitTooLarge();

    constructor(address owner_, uint256 dailyLimit_) {
        owner = owner_;
        emit OwnershipTransferred(address(0), owner_);
        _setDailyLimit(dailyLimit_);
    }

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    // ── Playing ──────────────────────────────────────────────────────────────

    /// @notice Kudos `player` may still claim today.
    function claimableToday(address player) public view returns (uint256) {
        Day memory d = _days[player];
        uint256 used = d.day == _today() ? d.claimed : 0;
        return used >= dailyLimit ? 0 : dailyLimit - used;
    }

    /// @notice Adds Kudos the caller earned in play to their wallet, up to today's limit.
    function claim(uint256 amount) external {
        if (amount == 0) revert ZeroAmount();
        uint256 available = claimableToday(msg.sender);
        if (amount > available) revert OverDailyLimit(amount, available);
        uint64 today = _today();
        Day memory d = _days[msg.sender];
        uint256 used = d.day == today ? d.claimed : 0;
        // Fits: used + amount <= dailyLimit, and the owner sets dailyLimit.
        _days[msg.sender] = Day(today, uint192(used + amount));
        totalSupply += amount;
        balanceOf[msg.sender] += amount;
        emit Transfer(address(0), msg.sender, amount);
        emit Claimed(msg.sender, amount);
    }

    /// @notice Burns the caller's own Kudos, for hints and anything else the games charge for.
    function spend(uint256 amount) external {
        if (amount == 0) revert ZeroAmount();
        uint256 balance = balanceOf[msg.sender];
        if (amount > balance) revert NotEnoughKudos(amount, balance);
        unchecked {
            balanceOf[msg.sender] = balance - amount;
            totalSupply -= amount;
        }
        emit Transfer(msg.sender, address(0), amount);
        emit Spent(msg.sender, amount);
    }

    // ── Kudos stay with the player ───────────────────────────────────────────

    function allowance(address, address) external pure returns (uint256) {
        return 0;
    }

    function transfer(address, uint256) external pure returns (bool) {
        revert NotTransferable();
    }

    function transferFrom(address, address, uint256) external pure returns (bool) {
        revert NotTransferable();
    }

    function approve(address, uint256) external pure returns (bool) {
        revert NotTransferable();
    }

    // ── Owner ────────────────────────────────────────────────────────────────

    /// @notice Sets the daily claim limit. Lowering it doesn't touch Kudos already claimed.
    function setDailyLimit(uint256 limit) external onlyOwner {
        _setDailyLimit(limit);
    }

    /// @notice Starts handing the contract to `to`, who must accept. address(0) cancels.
    function transferOwnership(address to) external onlyOwner {
        pendingOwner = to;
        emit OwnershipTransferStarted(owner, to);
    }

    function acceptOwnership() external {
        if (msg.sender != pendingOwner) revert NotPendingOwner();
        emit OwnershipTransferred(owner, msg.sender);
        owner = msg.sender;
        pendingOwner = address(0);
    }

    /// @notice Leaves the daily limit as it is for good.
    function renounceOwnership() external onlyOwner {
        emit OwnershipTransferred(owner, address(0));
        owner = address(0);
        pendingOwner = address(0);
    }

    function _setDailyLimit(uint256 limit) private {
        // Keeps `used + amount` inside the uint192 the day record stores.
        if (limit > type(uint128).max) revert LimitTooLarge();
        dailyLimit = limit;
        emit DailyLimitChanged(limit);
    }

    function _today() private view returns (uint64) {
        return uint64(block.timestamp / 1 days);
    }
}
