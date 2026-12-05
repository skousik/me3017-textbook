% Evaluate the Laplace integral numerically and compare with the table.
% ME 3017, Unit 2.
s = 0.5;                                    % a real value of s

names = ["step", "exp", "ramp", "sin", "cos", "pulse"];
f = {@(t) ones(size(t)), @(t) exp(-t), @(t) t, @(t) sin(2*t), @(t) cos(2*t), @(t) double(t < 1)};
F = {@(s) 1/s, @(s) 1/(s + 1), @(s) 1/s^2, @(s) 2/(s^2 + 4), @(s) s/(s^2 + 4), @(s) (1 - exp(-s))/s};

for i = 1:numel(names)
    area = integral(@(t) f{i}(t).*exp(-s*t), 0, Inf);
    fprintf("%-6s  integral = %.5f   table F(s) = %.5f\n", names(i), area, F{i}(s));
end
