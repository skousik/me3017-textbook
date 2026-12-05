function [G, Gsym] = circuit_tf(parts, src, out)
%CIRCUIT_TF Transfer function of a linear circuit from its netlist.
%   [G, Gsym] = CIRCUIT_TF(parts, src, out) returns the transfer function G
%   (a tf object with the part values) and Gsym (symbolic, in the part names)
%   from the source to the output.
%   parts: string array, one row per part: type, name, value, node 1, node 2.
%          type is "R", "L", "C", "W" (a wire), or "A" (an isolating
%          amplifier with input node 1 and output node 2). Values accept the
%          prefixes p, n, u, m, k, M, and G, as in "4.7k" or "100u".
%   src:   ["V" or "I", + node, - node]. The - node is ground.
%   out:   ["V", part] for the voltage across a part (node 1 minus node 2),
%          ["I", part] for the current through it (node 1 to node 2), or
%          ["N", node] for a node voltage measured from ground.
%   Every part must connect to the source; the builder warns about parts that do not.
% ME 3017, Unit 6. Uses the Symbolic Math Toolbox and the Control System Toolbox.

syms s
% Merge the nodes that wires join.
nodes = unique([parts(:, 4); parts(:, 5); src(2); src(3)]);
root = containers.Map(cellstr(nodes), cellstr(nodes));
for k = 1:size(parts, 1)
    if parts(k, 1) == "W"
        a = findroot(root, parts(k, 4)); b = findroot(root, parts(k, 5));
        if ~strcmp(a, b), root(a) = b; end
    end
end
P = parts(parts(:, 1) ~= "W", :);
net = @(x) string(findroot(root, x));
netsOf = @(list) string(cellfun(@(x) findroot(root, x), cellstr(list), "UniformOutput", false));
n1 = netsOf(P(:, 4)); n2 = netsOf(P(:, 5));
gnd = net(src(3)); top = net(src(2));
nets = setdiff(unique([n1; n2; top]), gnd);

v = sym("v_" + nets).';                    % node voltages
cur = sym("i_" + (1:size(P, 1)));          % current through each part, node 1 to node 2
x = sym(P(:, 2)', "positive");             % part values as symbols
V = @(n) vnode(n, nets, v, gnd);

eqs = sym([]);
for k = 1:size(P, 1)
    a = V(n1(k)); b = V(n2(k));
    switch P(k, 1)
        case "R", eqs(end + 1) = a - b == x(k)*cur(k);
        case "L", eqs(end + 1) = a - b == x(k)*s*cur(k);
        case "C", eqs(end + 1) = cur(k) == x(k)*s*(a - b);
        case "A", eqs(end + 1) = b == x(k)*a;          % output = K * input
    end
end
% Node law at every node. An amplifier's input draws no current.
syms Isrc
unknowns = [v, cur];
for n = nets'
    leaving = sum(cur(n1 == n & P(:, 1) ~= "A"));
    entering = sum(cur(n2 == n));
    if n == top
        if src(1) == "V", entering = entering + Isrc; else, entering = entering + 1; end
    end
    eqs(end + 1) = leaving == entering;
end
if src(1) == "V"
    eqs(end + 1) = V(top) == 1;            % a unit input voltage
    unknowns = [unknowns, Isrc];
end
sol = solve(eqs, unknowns);

if out(1) == "N"
    y = V(net(out(2)));
else
    k = find(P(:, 2) == out(2), 1);
    if out(1) == "I", y = cur(k);
    elseif P(k, 1) == "A", y = V(n2(k));
    else, y = V(n1(k)) - V(n2(k));
    end
end
Gsym = simplifyFraction(subs(y, sol));
vals = sym(zeros(1, size(P, 1)));
for k = 1:size(P, 1), vals(k) = parse_value(P(k, 3)); end
[num, den] = numden(simplifyFraction(subs(Gsym, x, vals)));
G = tf(sym2poly(num), sym2poly(den));
end

function r = findroot(root, x)
r = char(x);
while ~strcmp(root(r), r), r = root(r); end
end

function out = vnode(n, nets, v, gnd)
if n == gnd, out = sym(0); else, out = v(nets == n); end
end

function q = parse_value(text)
pre = struct("p", -12, "n", -9, "u", -6, "m", -3, "k", 3, "M", 6, "G", 9);
text = char(text);
if isfield(pre, text(end))
    q = sym(text(1:end - 1))*sym(10)^pre.(text(end));
else
    q = sym(text);
end
end
